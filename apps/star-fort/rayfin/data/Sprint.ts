import { date, decimal, entity, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.leadSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.leadSub),
  exclude: ['leadSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.leadSub) })
export class Sprint {
  @uuid() id!: string;
  @text({ min: 1, max: 20 }) label!: string;
  @date() startsOn!: Date;
  @date() endsOn!: Date;
  @decimal() capacityHours!: number;
  @text({ min: 1, max: 60 }) leadSub!: string;
}
