import { env } from 'cloudflare:workers';
import { handleMcp } from '../server/mcp.js';

export const prerender = false;
export const ALL = ({ request }) => handleMcp(request, env);
