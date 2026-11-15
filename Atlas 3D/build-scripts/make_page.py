import json, sys
SP=sys.argv[1]
meta=json.load(open(f"{SP}/site/model_meta.json"))
src=open(f"{SP}/site/page_src.html").read()
page=src.replace("__META__",json.dumps({"anchors":meta["anchors"]},separators=(',',':')))
open(f"{SP}/site/index.html","w").write(page)
open(f"{SP}/site/test.html","w").write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}body{margin:0;font:14px system-ui}[hidden]{display:none!important}img{max-width:100%}</style></head><body>'+page+'</body></html>')
print('page KB',len(page)//1024)
