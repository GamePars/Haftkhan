#!/usr/bin/env python3
"""Serve a directory over HTTP on 127.0.0.1 and keep running (for headless QA)."""
import http.server, socketserver, sys, os, functools

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
root = sys.argv[2] if len(sys.argv) > 2 else "."
Handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(("127.0.0.1", port), Handler) as httpd:
    print(f"serving {os.path.abspath(root)} on http://127.0.0.1:{port}", flush=True)
    httpd.serve_forever()
