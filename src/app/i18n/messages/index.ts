import { LANGS, type Lang, type LeafKeys, type MessageTree } from "../types";
import common from "./common";
import home from "./home";
import cafe from "./cafe";
import fastfood from "./fastfood";
import tableOrder from "./tableOrder";
import bank from "./bank";
import publicDocs from "./public";
import hospital from "./hospital";
import bus from "./bus";
import ktx from "./ktx";

/*
 * 번역 리소스 모음. 네임스페이스 = 공통(common) + 서비스별.
 * 키는 "common.cancel", "bus.selectDestination" 처럼 의미 기반으로 쓴다.
 */
const namespaces = {
  common,
  home,
  cafe,
  fastfood,
  tableOrder,
  bank,
  public: publicDocs,
  hospital,
  bus,
  ktx,
};

type Namespaces = typeof namespaces;
type Resources = { [N in keyof Namespaces]: Namespaces[N]["ko"] };

/** 타입으로 확인되는 번역 키 (예: "common.cancel") */
export type MessageKey = LeafKeys<Resources>;

function flatten(tree: MessageTree, prefix: string, out: Map<string, string>) {
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value === "string") out.set(prefix + key, value);
    else flatten(value, `${prefix}${key}.`, out);
  }
}

function build(lang: Lang): Map<string, string> {
  const out = new Map<string, string>();
  for (const [ns, byLang] of Object.entries(namespaces)) {
    flatten((byLang as Record<Lang, MessageTree>)[lang], `${ns}.`, out);
  }
  return out;
}

/** 언어별 { "a.b.c": "문구" } 사전 */
export const DICTIONARIES = Object.fromEntries(LANGS.map((lang) => [lang, build(lang)])) as Record<Lang, Map<string, string>>;
