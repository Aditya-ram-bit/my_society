"""Serve the exported MySociety demo for the share link (started by scripts/share.ps1).

Only files inside the given folder, no folder listings, a few security headers, and no request logging.
It listens on 127.0.0.1 only, so the Cloudflare tunnel is the only way in from outside this computer.

Usage: python share-server.py <port> <folder>
"""
import functools
import http.server
import sys


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.html': 'text/html; charset=utf-8',
        '.js': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.json': 'application/json',
        '.csv': 'text/csv; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.woff2': 'font/woff2',
        '.woff': 'font/woff',
        '.webp': 'image/webp',
        '.jpg': 'image/jpeg',
        '.png': 'image/png',
        '.pdf': 'application/pdf',
    }

    def list_directory(self, path):
        self.send_error(404, 'Not found')
        return None

    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    # A page asks for about 30 files at once through the tunnel. The default queue (5) made Windows refuse
    # some of them, which the link showed as 502 errors and a blank page.
    request_queue_size = 128
    daemon_threads = True


def main():
    port, folder = int(sys.argv[1]), sys.argv[2]
    server = Server(('127.0.0.1', port), functools.partial(Handler, directory=folder))
    server.serve_forever()


if __name__ == '__main__':
    main()
