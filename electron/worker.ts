// Out of the main process: a 193MB history costs 575ms to parse, and that is
// the loop drawing menus. Each window hands this process a port of its own.
import { createPortWorker } from '@lib/apis/utils/portWorkerUtils';

import type { ClientMessage } from '@lib/apis/messages';

interface ClientEvent {
  readonly data: ClientMessage;
}

process.parentPort
  .on('message', ({ ports: [port] }) => {
    if (port == null) {
      return;
    }

    const worker = createPortWorker(port);

    port
      .on('message', ({ data }: ClientEvent) => {
        void worker.receive(data);
      });

    port.on('close', worker.close);
    port.start();
  });
