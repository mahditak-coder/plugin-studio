// گذرگاه رویدادها برای SSE. هر رویداد شامل slug است تا UI فقط مربوط به پروژهٔ جاری را نمایش دهد.
import { EventEmitter } from 'node:events';

export const bus = new EventEmitter();
bus.setMaxListeners(100);

export function emit(slug, event) {
  bus.emit('progress', { slug, at: new Date().toISOString(), ...event });
}
