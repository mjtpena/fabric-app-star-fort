import { date, decimal, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.ownerSub),
  exclude: ['ownerSub'],
})
@role('authenticated', 'delete', { policy: (claims, item) => claims.sub.eq(item.ownerSub) })
export class Control {
  @uuid() id!: string;
  @uuid() domainId!: string;
  @text({ min: 1, max: 20 }) code!: string;
  @text({ min: 3, max: 120 }) title!: string;
  @decimal() maxPoints!: number;
  @decimal() currentPoints!: number;
  @decimal() effortHours!: number;
  @int() exposure!: number;
  @set('todo', 'in_sprint', 'done', 'exception', 'blocked')
  status!: 'todo' | 'in_sprint' | 'done' | 'exception' | 'blocked';
  @text({ min: 1, max: 60 }) ownerSub!: string;
  @text({ min: 1, max: 100 }) ownerName!: string;
  @text({ max: 300, optional: true }) evidence?: string;
  @text({ max: 300, optional: true }) exceptionReason?: string;
  @date({ optional: true }) exceptionUntil?: Date;
}
