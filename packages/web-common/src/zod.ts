import { z } from 'zod';

// Zod would otherwise try eval to speed itself up, which a content security policy without
// 'unsafe-eval' blocks and reports.
z.config({ jitless: true });
