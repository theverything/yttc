import { useEffect, useState } from "preact/hooks";
import {
  type Channels,
  getChannels,
  onChannelsChanged,
  removeChannel,
  saveChannel,
} from "../shared/channels";

/**
 * Saved channel mappings, kept in sync with storage (including changes made
 * from another extension page). `channels` is null until the first load.
 */
export function useChannels() {
  const [channels, setChannels] = useState<Channels | null>(null);

  useEffect(() => {
    let active = true;
    const unsubscribe = onChannelsChanged((next) => {
      if (active) setChannels(next);
    });
    void getChannels().then((loaded) => {
      if (active) setChannels(loaded);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return { channels, save: saveChannel, remove: removeChannel };
}
