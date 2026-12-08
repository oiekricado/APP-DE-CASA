import type { NextFunction, Request, Response } from 'express';

/** Express 4 no atrapa rechazos de handlers async: este wrapper los manda al error handler. */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
