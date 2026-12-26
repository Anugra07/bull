"""Exercise Caddy on loopback using a temporary certificate and one-use login.
Usage from frontend: python3 tests/gateway.py /path/to/caddy 3000
"""
import base64
import http.client
import os
from pathlib import Path
import secrets
import ssl
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

caddy = sys.argv[1]
port = 18747
with tempfile.TemporaryDirectory() as scratch:
    key = str(Path(scratch) / "test-key.pem")
    cert = str(Path(scratch) / "test-cert.pem")
    subprocess.run(["openssl", "req", "-newkey", "rsa:2048", "-nodes", "-x509",
                    "-days", "1", "-subj", "/CN=127.0.0.1", "-addext",
                    "subjectAltName=IP:127.0.0.1", "-keyout", key, "-out", cert],
                   check=True, stderr=subprocess.PIPE)
    password = secrets.token_hex(24)
    digest = subprocess.check_output([caddy, "hash-password"],
                                     input=password.encode()).decode().strip()
    env = dict(os.environ, BULL_CERT=cert, BULL_KEY=key, BULL_USER="test",
               BULL_HASH=digest, BULL_HOST="127.0.0.1", BULL_PORT=str(port),
               BULL_BIND="127.0.0.1", BULL_NODE_PORT=sys.argv[2],
               XDG_DATA_HOME=scratch, XDG_CONFIG_HOME=scratch, HOME=scratch)
    context = ssl.create_default_context(cafile=cert)
    def check(path, expected, auth=True, body=None):
        start = time.monotonic()
        conn = http.client.HTTPSConnection("127.0.0.1",port,context=context,timeout=15)
        try:
            headers = {"Content-Type":"application/json"}
            if auth:
                headers["Authorization"]="Basic "+base64.b64encode(("test:"+password).encode()).decode()
            conn.request("GET" if body is None else "POST",path,body,headers)
            res=conn.getresponse()
            assert res.status==expected,(path,expected,res.status)
            content=res.read()
            if expected==200 and path=="/api/health":
                assert b'"status":"ok"' in content
            return time.monotonic()-start
        finally:
            conn.close()
    proc = subprocess.Popen([caddy, "run", "--config", "Caddyfile"],env=env,stderr=subprocess.PIPE)
    try:
        for i in range(50):
            if proc.poll() is not None:
                raise RuntimeError("Gateway did not start. Check Caddyfile and ports.")
            try:
                check("/",401,False)
                break
            except ConnectionRefusedError:
                time.sleep(.1)
        else:
            raise RuntimeError("Gateway timeout")
        for path in ["/api/health","/saved","/guide","/"]:
            check(path,401,False)
            check(path,200)
        check("/api/analyze",401,False,b"{}")
        check("/api/analyze",422,True,b"{}")
        check("/api/analyze",413,True,b"x"*65001)
        print("TLS, login, protected routes and size checks passed")
        with ThreadPoolExecutor(max_workers=5) as pool:
            latencies=sorted(pool.map(lambda _:check("/api/health",200),range(40)))
        print("40 authenticated health requests, concurrency 5, p95 ms",round(1000*latencies[37]))
    finally:
        proc.terminate()
        proc.wait(timeout=10)
