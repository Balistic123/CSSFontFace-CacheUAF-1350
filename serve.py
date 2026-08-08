#!/usr/bin/env python3
"""Serve this folder over HTTPS (PS4 browser requires HTTPS for many WebKit APIs)."""
import http.server
import os
import ssl
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 443
CERT = os.path.join(os.path.dirname(__file__), "localhost.pem")

if not os.path.isfile(CERT):
    print("Missing localhost.pem — generate with mkcert or openssl, or use HTTP on port 8080:")
    print("  python -m http.server 8080")
    sys.exit(1)

os.chdir(os.path.dirname(os.path.abspath(__file__)))
server = http.server.HTTPServer(("0.0.0.0", PORT), http.server.SimpleHTTPRequestHandler)
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
ctx.load_cert_chain(CERT)
server.socket = ctx.wrap_socket(server.socket, server_side=True)
print(f"Serving https://0.0.0.0:{PORT}/  (open https://<your-pc-ip>:{PORT}/ on PS4)")
server.serve_forever()
