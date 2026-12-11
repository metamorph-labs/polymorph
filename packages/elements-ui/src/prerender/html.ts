import {
  parse,
  parseFragment,
  serialize,
  serializeOuter,
  type DefaultTreeAdapterTypes as Tree,
} from 'parse5'

import { PREFIX } from '@polymorph/elements/definition'

/**
 * The page as `polymorph prerender` reads and writes it: parsed with parse5,
 * which parses as a browser does, with each node's place in the source, so
 * the prerenderer replaces each element it renders in the source text and
 * leaves every other byte of the page as it was.
 */

export type Node = Tree.ChildNode
export type Element = Tree.Element
export type Attribute = Element['attrs'][number]
type Parent = Tree.ParentNode

/** A page and whether it is a whole document or a fragment of one. */
export interface Page {
  readonly root: Parent
  readonly document: boolean
}

/** Whether a text starts a whole document: a doctype or an `<html>`, `<head>` or `<body>` tag. */
const DOCUMENT = /^\s*(?:<!--[\s\S]*?-->\s*)*<(?:!doctype|html|head|body)[\s>]/i

/** Reads a page: a whole document, or a fragment as a template's content reads it. */
export function parsePage(html: string): Page {
  return DOCUMENT.test(html)
    ? { root: parse(html, { sourceCodeLocationInfo: true }), document: true }
    : { root: parseFragment(html, { sourceCodeLocationInfo: true }), document: false }
}

/** Markup as a `<template>`'s content reads it, which is how an element reads the children it keeps. */
export const parseChildren = (html: string): Node[] => parseFragment(html).childNodes

export const isElement = (node: Node | Parent): node is Element => 'tagName' in node

export const isText = (node: Node): node is Tree.TextNode => node.nodeName === '#text'

export const isComment = (node: Node): node is Tree.CommentNode => node.nodeName === '#comment'

export const isTemplate = (node: Node): node is Tree.Template => node.nodeName === 'template'

/** Whether an element is one of the vocabulary's: its tag starts with `poly-`. */
export const isPoly = (node: Node): node is Element =>
  isElement(node) && node.tagName.startsWith(PREFIX)

/** The value of an element's attribute, or `null`. */
export const attributeOf = (element: Element, name: string): string | null =>
  element.attrs.find((attribute) => attribute.name === name)?.value ?? null

/** The children of a node; a template's are its content's. */
export const childrenOf = (node: Parent): Node[] =>
  isTemplate(node as Node) ? (node as Tree.Template).content.childNodes : node.childNodes

/** The elements a node holds, depth first, a template's content left out. */
export function* descendants(node: Parent): Generator<Element> {
  for (const child of node.childNodes) {
    if (!isElement(child)) continue
    yield child
    yield* descendants(child)
  }
}

/**
 * Text as an attribute's value holds it, in double quotes. Brackets and
 * single quotes are written as references too, though a browser reads them
 * as text inside the quotes, so a reader that scans the markup for a tag
 * finds none inside a value.
 */
export const escapeAttribute = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\u00a0/g, '&nbsp;')

/** An element's start tag with its attributes; an attribute with no value is written bare. */
export const startTag = (tag: string, attributes: readonly Attribute[]): string =>
  `<${tag}${attributes
    .map(({ name, value }) => (value === '' ? ` ${name}` : ` ${name}="${escapeAttribute(value)}"`))
    .join('')}>`

/** What a node's children are as markup. */
export const innerHTML = (node: Parent): string => serialize(node)

/** A node as markup. */
export const outerHTML = (node: Node): string => serializeOuter(node)

/** The source text an element spans: from its start tag to its end tag, both included. */
export function sourceSpan(element: Element): { start: number; end: number } | null {
  const location = element.sourceCodeLocation
  if (location === undefined || location === null) return null
  return { start: location.startOffset, end: location.endOffset }
}

/** The line an element starts on, counted from 1. */
export const lineOf = (element: Element): number => element.sourceCodeLocation?.startLine ?? 0
