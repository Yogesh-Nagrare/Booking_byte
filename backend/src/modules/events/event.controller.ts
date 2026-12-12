import type { Request, Response } from 'express';
import type { EventService } from './event.service';
import { addSeatsSchema, createEventSchema, updateEventSchema } from './event.schemas';
export class EventController {
  constructor(private readonly events: EventService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const input = createEventSchema.parse(req.body);
    res.status(201).json(await this.events.create(input));
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    res.json(await this.events.getById(String(req.params.id)));
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const patch = updateEventSchema.parse(req.body);
    res.json(await this.events.update(String(req.params.id), patch));
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    await this.events.delete(String(req.params.id));
    res.status(204).send();
  };

    addSeats = async (req: Request, res: Response): Promise<void> => {
    const { seats } = addSeatsSchema.parse(req.body);
    res.json(await this.events.addSeats(String(req.params.id), seats));
  };
}