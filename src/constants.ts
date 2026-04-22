export const GAME_CONSTANTS = {
  GRAVITY: 0.25,
  JUMP_STRENGTH: -5.5,
  PIPE_SPEED: 2.5,
  PIPE_SPAWN_RATE: 120, // frames
  PIPE_WIDTH: 60,
  PIPE_GAP: 160,
  BIRD_SIZE: 34,
  BIRD_X: 50,
  BIRD_START_Y: 250,
  GROUND_HEIGHT: 80,
};

export interface Pipe {
  x: number;
  topHeight: number;
  passed: boolean;
}
