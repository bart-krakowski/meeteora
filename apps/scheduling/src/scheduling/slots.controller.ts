import { Controller, Inject } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import {
  type ListSlotsRequest,
  type ListSlotsResponse,
  SchedulingPatterns,
} from '@meeteora/contracts';
import { parseInstant } from './instant';
import { SlotsService } from './slots.service';

@Controller()
export class SlotsController {
  constructor(@Inject(SlotsService) private readonly slots: SlotsService) {}

  @MessagePattern(SchedulingPatterns.listSlots)
  list(
    @Payload() { organizationId, from, to }: ListSlotsRequest,
  ): Promise<ListSlotsResponse> {
    return this.slots.list(
      organizationId,
      parseInstant(from),
      parseInstant(to),
    );
  }
}
