import type { Request, Response } from 'express';
import type { EventQueryService } from './event-query.service';
import { listEventsSchema, searchEventsSchema } from './event-query.schemas';

export class EventQueryController {
  constructor(private readonly queries: EventQueryService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.queries.search(listEventsSchema.parse(req.query)));
  };

  search = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.queries.search(searchEventsSchema.parse(req.query)));
  };
}