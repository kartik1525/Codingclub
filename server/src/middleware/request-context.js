import { randomUUID } from 'node:crypto';

export function requestContext(logger) {
  return (req, res, next) => {
    const start = performance.now();
    req.id = randomUUID();
    res.setHeader('X-Request-Id', req.id);
    req.log = logger.child({ requestId: req.id });
    const report = aborted => {
      req.log.info({
        method: req.method,
        ...(res.headersSent ? { status: res.statusCode } : {}),
        durationMs: Math.round(performance.now() - start),
        aborted,
      }, 'HTTP request');
    };
    res.once('finish', () => report(false));
    res.once('close', () => { if (!res.writableFinished) report(true); });
    next();
  };
}
