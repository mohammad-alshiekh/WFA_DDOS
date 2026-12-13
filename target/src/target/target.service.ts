import { Injectable } from '@nestjs/common';

@Injectable()
export class TargetService {
  sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  cpuIntensive(iterations = 500000): number {
    const boundedIterations = Math.max(1, Math.min(1000000, Math.floor(iterations)));
    let result = 0;
    for (let i = 0; i < boundedIterations; i += 1) {
      result += Math.sqrt(i) * Math.sin(i);
    }
    return result;
  }
}
