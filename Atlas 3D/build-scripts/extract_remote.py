import io, sys, zipfile, os, fnmatch
from remotezip import HttpFile
url, outdir = sys.argv[1], sys.argv[2]; pats = sys.argv[3:]
z = zipfile.ZipFile(io.BufferedReader(HttpFile(url), buffer_size=1<<20))
for i in z.infolist():
    if i.is_dir(): continue
    if any(fnmatch.fnmatch(i.filename, p) for p in pats):
        dest = os.path.join(outdir, os.path.basename(i.filename))
        with z.open(i) as src, open(dest, 'wb') as f: f.write(src.read())
        print('got', i.filename, os.path.getsize(dest))
