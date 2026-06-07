const { z } = require('zod');
const schema = z.object({
  q: z.string().nullable().optional()
});
console.log(schema.parse({ q: null }));
console.log(schema.parse({ }));
