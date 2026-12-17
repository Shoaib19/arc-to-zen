"""Tiny Marionette client for the sandbox Zen. Usage: python3 -I mn.py <script.js | -> [screenshot.png]
Runs the JS (async body, may `await`/`return`) in chrome context; prints JSON result (or writes to $OUT)."""
import base64, json, os, socket, sys

PORT = 28282


class M:
    def __init__(self):
        self.s = socket.create_connection(("127.0.0.1", PORT), timeout=180)
        self.id = 0
        self._recv()

    def _recv(self):
        buf = b""
        while b":" not in buf:
            buf += self.s.recv(1)
        n, rest = buf.split(b":", 1)
        n = int(n)
        while len(rest) < n:
            rest += self.s.recv(n - len(rest))
        return json.loads(rest)

    def cmd(self, name, params=None):
        self.id += 1
        data = json.dumps([0, self.id, name, params or {}]).encode()
        self.s.sendall(str(len(data)).encode() + b":" + data)
        while True:
            r = self._recv()
            if r[0] == 1 and r[1] == self.id:
                if r[2]:
                    raise RuntimeError(json.dumps(r[2])[:2000])
                return r[3]


m = M()
m.cmd("WebDriver:NewSession", {"capabilities": {}})
m.cmd("Marionette:SetContext", {"value": "chrome"})
src = sys.stdin.read() if sys.argv[1] == "-" else open(sys.argv[1]).read()
res = m.cmd("WebDriver:ExecuteScript", {"script": "return (async () => {\n" + src + "\n})();", "args": [], "sandbox": "system"})
text = json.dumps(res.get("value"), indent=1, ensure_ascii=False)
if os.environ.get("OUT"):
    open(os.environ["OUT"], "w").write(text)
    print("wrote", os.environ["OUT"], len(text), "bytes")
else:
    print(text)
if len(sys.argv) > 2:
    shot = m.cmd("WebDriver:TakeScreenshot", {"full": False})
    open(sys.argv[2], "wb").write(base64.b64decode(shot["value"]))
m.cmd("WebDriver:DeleteSession")
