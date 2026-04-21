from urllib.parse import urlparse, urljoin
from flask import request


def is_safe_url(target):
    base = urlparse(request.host_url)
    dest = urlparse(urljoin(request.host_url, target))
    return dest.scheme in ("http", "https") and base.netloc == dest.netloc
