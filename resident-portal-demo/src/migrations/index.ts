import * as migration_20261211_144333_init from './20261211_144333_init';
import * as migration_20261211_144334_initial_expand from './20261211_144334_initial_expand';

export const migrations = [
  {
    up: migration_20261211_144333_init.up,
    down: migration_20261211_144333_init.down,
    name: '20261211_144333_init'
  },
  {
    up: migration_20261211_144334_initial_expand.up,
    down: migration_20261211_144334_initial_expand.down,
    name: '20261211_144334_initial_expand',
  },
];
