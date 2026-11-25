import { auth, preflight } from './_core.js';
import { withDb } from './_db.js';
export const POST = (req: Request) => withDb(req, auth);
export const OPTIONS = () => preflight();
