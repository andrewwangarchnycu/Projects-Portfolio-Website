"""Scope the demo stylesheet under .uhg so it can live inside the portfolio's project page."""
import re, sys
src, dst = sys.argv[1], sys.argv[2]
css = open(src, encoding="utf-8").read()

def scope_sel(sel):
    sel = sel.strip()
    if sel in (":root", "body"): return ".uhg"
    if sel == "html": return None
    if sel.startswith("#tip") or sel.startswith("#load"): return sel          # unique ids, placed by the host
    if sel == "footer": return ".uhg .uhg-notes"
    if sel == "*": return ".uhg, .uhg *"
    return ".uhg " + sel

def rules(block):
    out, i = [], 0
    while i < len(block):
        j = block.find("{", i)
        if j < 0: break
        head = block[i:j].strip()
        if head.startswith("@media"):
            depth, k = 1, j + 1
            while depth:
                depth += {"{": 1, "}": -1}.get(block[k], 0); k += 1
            out.append(head + "{" + rules(block[j + 1:k - 1]) + "}")
            i = k
            continue
        k = block.find("}", j)
        body = block[j + 1:k]
        sels = [s for s in (scope_sel(x) for x in head.split(",")) if s]
        if sels: out.append(",".join(sels) + "{" + body + "}")
        i = k + 1
    return "\n".join(out)

open(dst, "w", encoding="utf-8").write(
    "/* Interactive results (demos/urban-heat-graph/style.css), scoped under .uhg for the project page.\n"
    "   Generated; edit the overrides in css/results-theme.css instead. */\n" + rules(css) + "\n")
