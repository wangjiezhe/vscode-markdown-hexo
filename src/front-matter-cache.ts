import * as vscode from 'vscode';
import yaml from 'js-yaml';

/**
 * Front-matter cache entry
 */
interface CacheEntry {
    typoraRootUrl?: string;
    version: number;  // store document version
}

/**
 * Front-matter cache service
 * Parses and caches typora-root-url from markdown front-matter
 */
export class FrontMatterCache {
    private cache = new Map<string, CacheEntry>();

    /**
     * Get typora-root-url for a document
     */
    async getTyporaRootUrl(document: vscode.TextDocument): Promise<string | undefined> {
        const uriStr = document.uri.toString();
        const cached = this.cache.get(uriStr);

        if (cached && this.isValid(cached, document.version)) {
            return cached.typoraRootUrl;
        }

        // Parse front-matter
        const rootUrl = this.parseFrontMatter(document);

        this.cache.set(uriStr, {
            typoraRootUrl: rootUrl,
            version: document.version,  // store version
        });

        return rootUrl;
    }

    /**
     * Parse typora-root-url from raw markdown text synchronously
     */
    static parseTyporaRootUrl(text: string): string | undefined {
        const fmMatch = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
        if (!fmMatch) {
            return undefined;
        }
        try {
            const fmData = yaml.load(fmMatch[1]) as Record<string, any>;
            return fmData?.['typora-root-url'] as string | undefined;
        } catch {
            return undefined;
        }
    }

    /**
     * Parse front-matter to extract typora-root-url
     */
    private parseFrontMatter(document: vscode.TextDocument): string | undefined {
        const text = document.getText();
        return FrontMatterCache.parseTyporaRootUrl(text);
    }

    /**
     * Check if cache entry is valid
     */
    private isValid(entry: CacheEntry, currentVersion: number): boolean {
        // Check document version - if version changed, cache is stale
        if (entry.version !== currentVersion) {
            return false;
        }
        return true;
    }

    /**
     * Invalidate cache for a document
     */
    invalidate(document: vscode.Uri): void {
        this.cache.delete(document.toString());
    }

    /**
     * Invalidate all cache entries
     */
    clear(): void {
        this.cache.clear();
    }
}

/**
 * Create document change subscription to invalidate cache
 */
export function createCacheInvalidationSubscription(cache: FrontMatterCache): vscode.Disposable {
    return vscode.workspace.onDidChangeTextDocument((event) => {
        cache.invalidate(event.document.uri);
    });
}
