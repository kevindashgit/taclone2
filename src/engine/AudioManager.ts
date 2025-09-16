import { Audio } from 'expo-av';
import { AUDIO } from '../utils/constants';

export class AudioManager {
  private sounds: Map<string, Audio.Sound> = new Map();
  private isEnabled: boolean = true;
  private masterVolume: number = AUDIO.MASTER_VOLUME;

  async initialize(): Promise<void> {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        staysActiveInBackground: false,
        interruptionModeIOS: Audio.INTERRUPTION_MODE_IOS_MIX_WITH_OTHERS,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        interruptionModeAndroid: Audio.INTERRUPTION_MODE_ANDROID_DO_NOT_MIX,
        playThroughEarpieceAndroid: false
      });

      await this.preloadSounds();
    } catch (error) {
      console.warn('Failed to initialize audio:', error);
    }
  }

  private async preloadSounds(): Promise<void> {
    const soundFiles = {
      match: require('../../assets/sounds/match.wav'),
      fall: require('../../assets/sounds/fall.wav'),
      swap: require('../../assets/sounds/swap.wav'),
      combo: require('../../assets/sounds/combo.wav'),
      gameOver: require('../../assets/sounds/gameOver.wav'),
      levelUp: require('../../assets/sounds/levelUp.wav')
    };

    for (const [name, source] of Object.entries(soundFiles)) {
      try {
        const { sound } = await Audio.Sound.createAsync(source);
        this.sounds.set(name, sound);
      } catch (error) {
        console.warn(`Failed to load sound ${name}:`, error);
      }
    }
  }

  async playSound(
    name: string, 
    volume?: number, 
    rate?: number, 
    shouldLoop?: boolean
  ): Promise<void> {
    if (!this.isEnabled) return;

    const sound = this.sounds.get(name);
    if (!sound) {
      console.warn(`Sound ${name} not found`);
      return;
    }

    try {
      await sound.setPositionAsync(0);
      await sound.setVolumeAsync((volume || this.getDefaultVolume(name)) * this.masterVolume);
      
      if (rate) {
        await sound.setRateAsync(rate, true);
      }

      await sound.setIsLoopingAsync(shouldLoop || false);
      await sound.playAsync();
    } catch (error) {
      console.warn(`Failed to play sound ${name}:`, error);
    }
  }

  async stopSound(name: string): Promise<void> {
    const sound = this.sounds.get(name);
    if (sound) {
      try {
        await sound.stopAsync();
      } catch (error) {
        console.warn(`Failed to stop sound ${name}:`, error);
      }
    }
  }

  async pauseSound(name: string): Promise<void> {
    const sound = this.sounds.get(name);
    if (sound) {
      try {
        await sound.pauseAsync();
      } catch (error) {
        console.warn(`Failed to pause sound ${name}:`, error);
      }
    }
  }

  async stopAllSounds(): Promise<void> {
    for (const [name] of this.sounds) {
      await this.stopSound(name);
    }
  }

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    if (!enabled) {
      this.stopAllSounds();
    }
  }

  isAudioEnabled(): boolean {
    return this.isEnabled;
  }

  private getDefaultVolume(soundName: string): number {
    switch (soundName) {
      case 'match':
        return AUDIO.MATCH_VOLUME;
      case 'fall':
        return AUDIO.FALL_VOLUME;
      case 'swap':
        return AUDIO.SWAP_VOLUME;
      case 'combo':
        return AUDIO.COMBO_VOLUME;
      default:
        return 0.7;
    }
  }

  async playMatchSound(comboLevel: number = 1): Promise<void> {
    const rate = Math.min(1.5, 1 + (comboLevel - 1) * 0.1);
    await this.playSound('match', undefined, rate);
  }

  async playFallSound(): Promise<void> {
    await this.playSound('fall', AUDIO.FALL_VOLUME);
  }

  async playSwapSound(): Promise<void> {
    await this.playSound('swap', AUDIO.SWAP_VOLUME);
  }

  async playComboSound(comboLevel: number): Promise<void> {
    const volume = Math.min(1, AUDIO.COMBO_VOLUME + (comboLevel - 1) * 0.1);
    const rate = Math.min(2, 1 + (comboLevel - 1) * 0.2);
    await this.playSound('combo', volume, rate);
  }

  async playGameOverSound(): Promise<void> {
    await this.playSound('gameOver', 0.8);
  }

  async playLevelUpSound(): Promise<void> {
    await this.playSound('levelUp', 0.9);
  }

  async cleanup(): Promise<void> {
    for (const [name, sound] of this.sounds) {
      try {
        await sound.unloadAsync();
      } catch (error) {
        console.warn(`Failed to unload sound ${name}:`, error);
      }
    }
    this.sounds.clear();
  }
}