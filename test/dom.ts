import { parseFragment } from "parse5";

export type Tree = { tag: string; attrs: [string, string][]; children: Tree[] } | string;

type P5 = { nodeName: string; tagName?: string; value?: string; attrs?: { name: string; value: string }[]; childNodes?: P5[]; content?: P5 };

/** Parses markup into a comparable tree: elements in order, attribute names and values (order ignored), text. */
export function tree(html: string): Tree[] {
  const conv = (n: P5): Tree[] => {
    if (n.nodeName === "#text") return n.value === undefined || n.value === "" ? [] : [n.value];
    if (n.tagName === undefined) return [];
    const attrs = (n.attrs ?? []).map((a): [string, string] => [a.name, a.value]).sort((a, b) => a[0].localeCompare(b[0]));
    return [{ tag: n.tagName, attrs, children: (n.childNodes ?? []).flatMap(conv) }];
  };
  return ((parseFragment(html) as unknown as P5).childNodes ?? []).flatMap(conv);
}
