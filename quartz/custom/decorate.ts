import { cloneElement, ComponentChildren, VNode } from "preact"
import { QuartzComponent, QuartzComponentProps } from "../components/types"

type Props = Record<string, unknown> & { children?: ComponentChildren; class?: string }

/** A rendered element or component element, before Preact renders it to HTML. */
export type Node = VNode<Props>

/**
 * Decides what replaces `node` in the rendered tree: the node itself (possibly a changed
 * copy), `null` to drop it, or other children to splice into its place.
 */
export type Edit = (node: Node, props: QuartzComponentProps) => ComponentChildren

export function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && "type" in value && "props" in value
}

export function hasClass(node: Node, name: string): boolean {
  const cls = node.props.class
  return typeof cls === "string" && cls.split(/\s+/).includes(name)
}

export function isElement(node: Node, tag: string, cls?: string): boolean {
  return node.type === tag && (cls === undefined || hasClass(node, cls))
}

/** A copy of `node` with `props` merged over its own. */
export function withProps(node: Node, props: Record<string, unknown>): Node {
  return cloneElement(node, props) as Node
}

/** Applies `edit` to every node of `tree`, children first. */
export function editTree(
  tree: ComponentChildren,
  edit: (node: Node) => ComponentChildren,
): ComponentChildren {
  if (Array.isArray(tree)) return tree.map((child) => editTree(child, edit))
  if (!isNode(tree)) return tree
  const children = tree.props.children
  const node =
    children === undefined ? tree : (cloneElement(tree, {}, editTree(children, edit)) as Node)
  return edit(node)
}

/**
 * Wraps an upstream component so its rendered output passes through `edit`. The upstream
 * component keeps its CSS and scripts; only the markup it returns is changed. The upstream
 * component must be a plain function of its props (no hooks), as Quartz components are.
 */
export function decorate(component: QuartzComponent, edit: Edit): QuartzComponent {
  const Decorated: QuartzComponent = (props: QuartzComponentProps) =>
    editTree(component(props) as ComponentChildren, (node) => edit(node, props))
  Decorated.displayName = component.displayName
  Decorated.css = component.css
  Decorated.beforeDOMLoaded = component.beforeDOMLoaded
  Decorated.afterDOMLoaded = component.afterDOMLoaded
  return Decorated
}
