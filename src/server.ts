import express from 'express';
import { McpServer, ResourceTemplate } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { duckSearch } from './duckSearch.js';

/**
 * Entry point for the demo MCP server.
 * Run in development mode with:  npm run dev
 * Build for production with:     npm run build && npm start
 */

async function main() {
  // 1. Create an MCP server instance
  const server = new McpServer({
    name: 'ddg-app',
    version: '1.0.0'
  });

  // 2. Web search tool using DuckDuckGo (similar to original Python logic)
  server.registerTool(
    'web-search',
    {
      title: 'DuckDuckGo Web Search',
      description: 'Retrieve web search results from DuckDuckGo',
      inputSchema: {
        query: z.string().describe('The search query string'),
        max_results: z
          .number()
          .int()
          .min(1)
          .max(50)
          .default(10)
          .describe('Maximum number of results to return')
      },
      outputSchema: {
        count: z.number(),
        results: z.array(
          z.object({
            title: z.string(),
            link: z.string(),
            snippet: z.string(),
            position: z.number()
          })
        )
      }
    },
    async ({ query, max_results }) => {
      const results = await duckSearch(query, max_results ?? 10);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(results)
          }
        ],
        structuredContent: results as unknown as { [key: string]: unknown }
      };
    }
  );

  // 3. Register a dynamic greeting resource
  server.registerResource(
    'greeting',
    new ResourceTemplate('greeting://{name}', { list: undefined }),
    {
      title: 'Greeting Resource',
      description: 'Returns a friendly greeting for any name'
    },
    async (uri, { name }) => ({
      contents: [
        {
          uri: uri.href,
          text: `Hello, ${name}!`
        }
      ]
    })
  );

  // 4. Set up Express with Streamable HTTP transport
  const app = express();
  app.use(express.json());

  // Health checks for Render (GET)
  app.get('/', (_req, res) => {
    res.status(200).send('OK');
  });
  app.get('/mcp', (_req, res) => {
    res.status(200).send('MCP OK');
  });

  app.post('/mcp', async (req, res) => {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true
    });

    res.on('close', () => {
      transport.close();
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  const port = parseInt(process.env.PORT || '3000', 10);
  app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`MCP server running at http://localhost:${port}/mcp`);
  });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start server', err);
  process.exit(1);
});
