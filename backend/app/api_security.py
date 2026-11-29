"""Bound API requests and keep request data out of error responses and logs."""

import logging

from fastapi.exceptions import RequestValidationError
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send


MAX_API_BODY_BYTES = 256 * 1024
_LOGGER = logging.getLogger(__name__)


async def request_validation_error(_request, exc: RequestValidationError) -> JSONResponse:
    # Keep FastAPI's detail array and omit raw input and exception context.
    return JSONResponse(status_code=422, content={
        "detail": [{key: error[key] for key in ("loc", "msg", "type")} for error in exc.errors()],
    })


class ApiSecurityMiddleware:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        path = scope.get("path", "")
        if scope["type"] != "http" or not (path == "/api" or path.startswith("/api/")):
            await self.app(scope, receive, send)
            return

        too_large = JSONResponse({"detail": "Request body too large"}, status_code=413)
        for name, value in scope["headers"]:
            if name == b"content-length":
                length = value.lstrip(b"0")
                if length.isdigit() and (
                    len(length) > len(str(MAX_API_BODY_BYTES)) or int(length) > MAX_API_BODY_BYTES
                ):
                    await too_large(scope, receive, send)
                    return

        # Check the whole body before routing, including requests that omit a
        # length or arrive in chunks. Buffer at most the configured limit.
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > MAX_API_BODY_BYTES:
                await too_large(scope, receive, send)
                return
            body.extend(chunk)
            if not message.get("more_body", False):
                break

        async def replay() -> dict:
            nonlocal body
            if body is None:
                return await receive()
            data, body = bytes(body), None
            return {"type": "http.request", "body": data, "more_body": False}

        started = False

        async def send_response(message):
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            await self.app(scope, replay, send_response)
        except Exception:
            # Avoid logging exception chains, which may contain transcript or
            # provider data. A response that has started cannot be replaced.
            _LOGGER.error("Unhandled API request failure")
            if not started:
                await JSONResponse({"detail": "Internal server error"}, status_code=500)(scope, receive, send)
