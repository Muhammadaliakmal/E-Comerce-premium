/**
 * Catalog HTTP adapters. Controllers translate HTTP ↔ service and hold no business
 * logic; they never touch the database (Article VII). Validated, typed values are read
 * from `req.validated` — never the raw request.
 */
import type { RequestHandler } from 'express';
import type { CatalogQuery, ProductSlugParam } from '@cartflow/contracts';
import type { CatalogService } from './catalog.service.js';

export interface CatalogController {
  list: RequestHandler;
  detail: RequestHandler;
}

export function createCatalogController(service: CatalogService): CatalogController {
  const list: RequestHandler = async (req, res) => {
    res.status(200).json(await service.list(req.validated?.query as CatalogQuery));
  };

  const detail: RequestHandler = async (req, res) => {
    const { slug } = req.validated?.params as ProductSlugParam;
    res.status(200).json(await service.detail(slug));
  };

  return { list, detail };
}
