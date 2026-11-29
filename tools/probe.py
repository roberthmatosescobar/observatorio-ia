import json, time, re, sys
from datetime import datetime, timezone
import requests, feedparser
UA={"User-Agent":"Mozilla/5.0 (compatible; ObservatorioRoberthMatos/1.0)"}
out=[]
for name,url in json.load(open('tools/candidates.json')):
    r={"name":name,"url":url}
    try:
        resp=requests.get(url,headers=UA,timeout=20,allow_redirects=True)
        r["status"]=resp.status_code
        f=feedparser.parse(resp.content)
        es=f.entries
        r["n"]=len(es)
        if es:
            r["with_summary"]=round(100*sum(1 for e in es if len(re.sub('<[^>]+>','',e.get('summary','') or ''))>60)/len(es))
            ds=[e.get('published_parsed') or e.get('updated_parsed') for e in es]
            ds=[datetime(*d[:6]) for d in ds if d]
            r["newest"]=max(ds).isoformat() if ds else None
            r["sample"]=es[0].get('title','')[:80]
            r["ai_hits"]=sum(1 for e in es if re.search(r'inteligencia artificial|\bIA\b|\bAI\b|artificial intelligence|ChatGPT|OpenAI', e.get('title','')+' '+e.get('summary',''), re.I))
    except Exception as ex:
        r["error"]=str(ex)[:120]
    out.append(r); print(r, flush=True); time.sleep(0.3)
json.dump(out,open('data/feed_probe.json','w'),ensure_ascii=False,indent=1)
