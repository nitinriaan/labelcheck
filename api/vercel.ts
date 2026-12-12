import vercelHandler from '../apps/api/dist/vercel.js';

export default {
  async fetch(request: Request): Promise<Response> {
    return vercelHandler(request);
  },
};
