import { date, decimal, entity, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class SprintItem {
  @uuid() id!: string;
  @uuid() sprintId!: string;
  @uuid() controlId!: string;
  @text({ min: 1, max: 60 }) ownerSub!: string;
  @decimal() plannedHours!: number;
  @date({ optional: true }) closedOn?: Date;
}
