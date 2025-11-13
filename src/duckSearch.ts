import axios from 'axios';
import { load } from 'cheerio';
import * as url from 'url';

export interface SearchResult {
  title: string;
  link: string;
  snippet: string;
  position: number;
}

export interface SearchResponse {
  count: number;
  results: SearchResult[];
}

const BASE_URL = 'https://html.duckduckgo.com/html';

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36'
};

/**
 * Perform a DuckDuckGo web search by scraping the HTML endpoint.
 * @param query Search query string
 * @param maxResults Maximum number of results (1-50)
 */
export async function duckSearch(query: string, maxResults = 10): Promise<SearchResponse> {
  const results: SearchResult[] = [];
  try {
    const formData = new url.URLSearchParams({
      q: query,
      b: '',
      kl: ''
    }).toString();

    const response = await axios.post<string>(BASE_URL, formData, {
      headers: {
        ...HEADERS,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      timeout: 30000
    });

    const $ = load(response.data);

    $('.result').each((_idx, elem) => {
      if (results.length >= maxResults) return false;

      const titleElem = $(elem).find('.result__title a');
      if (!titleElem.length) return;

      let link = titleElem.attr('href') ?? '';
      const title = titleElem.text().trim();

      // Skip ads with y.js
      if (link.includes('y.js')) return;

      // Clean redirect urls
      if (link.startsWith('//duckduckgo.com/l/?uddg=')) {
        try {
          link = decodeURIComponent(link.split('uddg=')[1].split('&')[0]);
        } catch {}
      }

      const snippet = $(elem).find('.result__snippet').text().trim();

      results.push({
        title,
        link,
        snippet,
        position: results.length + 1
      });
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('duckSearch error:', err);
  }

  return { count: results.length, results };
}
