import type MarkdownIt from 'markdown-it';
import type { Token } from 'markdown-it';
import path from 'node:path';
import markdownItAttrs from 'markdown-it-attrs';
import footnote from 'markdown-it-footnote';
import nunjucksTagPlugin from './nunjucks-tag';
import { FrontMatterCache, createCacheInvalidationSubscription } from './front-matter-cache';
import { ImageLinkProvider } from './image-link-provider';
import { ImageHoverProvider } from './image-hover-provider';
import { isAbsolutePath, isExternalUrl } from './path-utils';

// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';

// Front-matter cache for editor features
const frontMatterCache = new FrontMatterCache();

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {

	// Register document change subscription to invalidate cache
	context.subscriptions.push(createCacheInvalidationSubscription(frontMatterCache));

	// Register DocumentLinkProvider for Ctrl+click navigation with adjusted paths
	const linkProvider = new ImageLinkProvider(frontMatterCache);
	context.subscriptions.push(
		vscode.languages.registerDocumentLinkProvider(
			{ language: 'markdown' },
			linkProvider
		)
	);

	// Register HoverProvider for image preview with adjusted paths
	const hoverProvider = new ImageHoverProvider(frontMatterCache);
	context.subscriptions.push(
		vscode.languages.registerHoverProvider(
			{ language: 'markdown' },
			hoverProvider
		)
	);

	// 实现参考 https://code.visualstudio.com/api/extension-guides/markdown-extension
	return {
		extendMarkdownIt(md: MarkdownIt) {

			md.core.ruler.push('prefix_image_paths', (state) => {
				if (state.inlineMode) {
					return;
				}

				// Parse typora-root-url from front-matter in state.src
				const rootUrl = FrontMatterCache.parseTyporaRootUrl(state.src);
				if (!rootUrl) {
					return;
				}

				// Walk all tokens and mutate image src attributes
				const walkTokens = (tokens: Token[]) => {
					for (const token of tokens) {
						if (token.type === 'image') {
							const src = token.attrGet('src');
							if (src && !isAbsolutePath(src) && !isExternalUrl(src)) {
								token.attrSet('src', path.posix.join(rootUrl, src));
							}
						}
						// Recurse into nested tokens (inline tokens have children)
						if (token.children) {
							walkTokens(token.children);
						}
					}
				};

				walkTokens(state.tokens);
			});

			// 支持使用 `{}` 设置属性
			md.use(markdownItAttrs);

			// 支持渲染 Hexo 的 note 标签
			md.use(nunjucksTagPlugin);

			// 支持脚注 (footnote)
			md.use(footnote);

			return md;
		}
	};
}

// This method is called when your extension is deactivated
export function deactivate() { }
