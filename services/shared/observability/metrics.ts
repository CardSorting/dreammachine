/**
 * Metrics Collection Implementation
 * Lightweight metrics with Prometheus-compatible naming
 * 
 * @module services/shared/observability/metrics
 */

import type { IMetrics, MetricLabels } from './types';

/**
 * Metric types
 */
export type MetricType = 'counter' | 'histogram' | 'gauge';

/**
 * Metric entry
 */
interface MetricEntry {
  type: MetricType;
  name: string;
  value: number;
  labels: MetricLabels;
  timestamp: number;
}

/**
 * Histogram bucket configuration
 */
const DEFAULT_HISTOGRAM_BUCKETS = [5, 10, 25, 50, 75, 100, 250, 500, 750, 1000, 2500, 5000, 10000];

/**
 * Counter implementation
 */
export class Counter {
  private values: Map<string, number> = new Map();
  
  constructor(readonly name: string) {}
  
  increment(value: number = 1, labels: MetricLabels = {}): void {
    const key = this.labelsToKey(labels);
    const current = this.values.get(key) ?? 0;
    this.values.set(key, current + value);
  }
  
  get(labels: MetricLabels = {}): number {
    return this.values.get(this.labelsToKey(labels)) ?? 0;
  }
  
  reset(): void {
    this.values.clear();
  }
  
  private labelsToKey(labels: MetricLabels): string {
    return Object.entries(labels)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join(',');
  }
}

/**
 * Histogram implementation for latency tracking
 */
export class Histogram {
  private buckets: Map<string, number[]> = new Map();
  private sums: Map<string, number> = new Map();
  private counts: Map<string, number> = new Map();
  
  constructor(
    readonly name: string,
    private readonly bucketBoundaries: number[] = DEFAULT_HISTOGRAM_BUCKETS
  ) {}
  
  observe(value: number, labels: MetricLabels = {}): void {
    const key = this.labelsToKey(labels);
    
    // Initialize buckets if needed
    if (!this.buckets.has(key)) {
      this.buckets.set(key, new Array(this.bucketBoundaries.length + 1).fill(0));
      this.sums.set(key, 0);
      this.counts.set(key, 0);
    }
    
    // Update buckets
    const bucketCounts = this.buckets.get(key)!;
    for (let i = 0; i < this.bucketBoundaries.length; i++) {
      if (value <= this.bucketBoundaries[i]) {
        bucketCounts[i]++;
      }
    }
    bucketCounts[this.bucketBoundaries.length]++; // +Inf bucket
    
    // Update sum and count
    this.sums.set(key, (this.sums.get(key) ?? 0) + value);
    this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
  }
  
  getStats(labels: MetricLabels = {}): { count: number; sum: number; avg: number } {
    const key = this.labelsToKey(labels);
    const count = this.counts.get(key) ?? 0;
    const sum = this.sums.get(key) ?? 0;
    return {
      count,
      sum,
      avg: count > 0 ? sum / count : 0,
    };
  }
  
  reset(): void {
    this.buckets.clear();
    this.sums.clear();
    this.counts.clear();
  }
  
  private labelsToKey(labels: MetricLabels): string {
    return Object.entries(labels)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join(',');
  }
}

/**
 * Gauge implementation for current values
 */
export class Gauge {
  private values: Map<string, number> = new Map();
  
  constructor(readonly name: string) {}
  
  set(value: number, labels: MetricLabels = {}): void {
    this.values.set(this.labelsToKey(labels), value);
  }
  
  increment(value: number = 1, labels: MetricLabels = {}): void {
    const key = this.labelsToKey(labels);
    const current = this.values.get(key) ?? 0;
    this.values.set(key, current + value);
  }
  
  decrement(value: number = 1, labels: MetricLabels = {}): void {
    this.increment(-value, labels);
  }
  
  get(labels: MetricLabels = {}): number {
    return this.values.get(this.labelsToKey(labels)) ?? 0;
  }
  
  reset(): void {
    this.values.clear();
  }
  
  private labelsToKey(labels: MetricLabels): string {
    return Object.entries(labels)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join(',');
  }
}

/**
 * Metrics collector implementation
 */
export class MetricsCollector implements IMetrics {
  private counters: Map<string, Counter> = new Map();
  private histograms: Map<string, Histogram> = new Map();
  private gauges: Map<string, Gauge> = new Map();
  
  counter(name: string, labels?: MetricLabels): void {
    this.increment(name, 1, labels);
  }
  
  increment(name: string, value: number = 1, labels?: MetricLabels): void {
    if (!this.counters.has(name)) {
      this.counters.set(name, new Counter(name));
    }
    this.counters.get(name)!.increment(value, labels ?? {});
  }
  
  histogram(name: string, value: number, labels?: MetricLabels): void {
    if (!this.histograms.has(name)) {
      this.histograms.set(name, new Histogram(name));
    }
    this.histograms.get(name)!.observe(value, labels ?? {});
  }
  
  gauge(name: string, value: number, labels?: MetricLabels): void {
    if (!this.gauges.has(name)) {
      this.gauges.set(name, new Gauge(name));
    }
    this.gauges.get(name)!.set(value, labels ?? {});
  }
  
  timing(name: string, duration: number, labels?: MetricLabels): void {
    this.histogram(`${name}_duration_ms`, duration, labels);
  }
  
  getCounter(name: string): Counter | undefined {
    return this.counters.get(name);
  }
  
  getHistogram(name: string): Histogram | undefined {
    return this.histograms.get(name);
  }
  
  getGauge(name: string): Gauge | undefined {
    return this.gauges.get(name);
  }
  
  /**
   * Get all metrics as a snapshot
   */
  getSnapshot(): Record<string, unknown> {
    const snapshot: Record<string, unknown> = {};
    
    for (const [name, counter] of this.counters) {
      snapshot[`counter_${name}`] = counter.get();
    }
    
    for (const [name, histogram] of this.histograms) {
      snapshot[`histogram_${name}`] = histogram.getStats();
    }
    
    for (const [name, gauge] of this.gauges) {
      snapshot[`gauge_${name}`] = gauge.get();
    }
    
    return snapshot;
  }
  
  reset(): void {
    for (const counter of this.counters.values()) counter.reset();
    for (const histogram of this.histograms.values()) histogram.reset();
    for (const gauge of this.gauges.values()) gauge.reset();
  }
}

// Singleton instance
let metricsInstance: MetricsCollector | null = null;

/**
 * Get global metrics collector
 */
export function getMetrics(): MetricsCollector {
  if (!metricsInstance) {
    metricsInstance = new MetricsCollector();
  }
  return metricsInstance;
}

/**
 * Reset metrics (for testing)
 */
export function resetMetrics(): void {
  metricsInstance?.reset();
  metricsInstance = null;
}
