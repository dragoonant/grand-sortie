// Letterbox bars, the full-screen flash and the fade.
import { Container, Sprite, Texture } from 'pixi.js';
import { col } from '../fx/textures';

export const barHeight = (amount: number): number => amount * 140;

export class LetterboxLayer {
  readonly root = new Container();
  private top = new Sprite(Texture.WHITE);
  private bot = new Sprite(Texture.WHITE);
  constructor() {
    for (const s of [this.top, this.bot]) { s.tint = 0x000000; s.width = 1920 + 40; s.position.x = -20; this.root.addChild(s); }
  }
  apply(amount: number): void {
    const h = barHeight(amount);
    this.top.height = h + 400; this.top.position.y = -400;
    this.bot.height = h + 400; this.bot.position.y = 1080 - h;
  }
}

export class FlashLayer {
  readonly root = new Container();
  private flash = new Sprite(Texture.WHITE);
  private fade = new Sprite(Texture.WHITE);
  constructor() {
    for (const s of [this.flash, this.fade]) { s.width = 1920 + 40; s.height = 1080 + 800; s.position.set(-20, -400); this.root.addChild(s); }
    this.fade.tint = 0x000000;
  }
  apply(flash: number, color: string, fade: number): void {
    this.flash.visible = flash > 0.003;
    this.flash.alpha = flash;
    this.flash.tint = col(color);
    this.fade.visible = fade > 0.003;
    this.fade.alpha = fade;
  }
}
