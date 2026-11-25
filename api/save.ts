import { preflight, save } from './_core.js';
import { withDb } from './_db.js';
const handle = (req: Request) => withDb(req, save);
export const GET = handle;
export const PUT = handle;
export const DELETE = handle;
export const OPTIONS = () => preflight();
