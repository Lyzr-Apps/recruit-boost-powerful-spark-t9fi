'use client'

import React, { useState } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import {
  FiGrid, FiSearch, FiTarget, FiClipboard, FiCalendar, FiBarChart2, FiDollarSign,
  FiBriefcase, FiBell, FiTrendingUp, FiTrendingDown, FiCheck, FiX,
  FiActivity, FiAlertTriangle, FiChevronDown, FiChevronRight, FiCopy, FiSend,
  FiUser, FiUsers, FiMapPin, FiClock, FiAward,
  FiExternalLink, FiRefreshCw, FiCheckCircle, FiXCircle,
  FiArrowRight
} from 'react-icons/fi'

// ─── Agent IDs ───────────────────────────────────────────────
const AGENT_IDS = {
  sourcing: '699d8b49e072a8ecab79ae57',
  matching: '699d8b49e072a8ecab79ae59',
  evaluation: '699d8b4950b4c733eb376ff1',
  scheduler: '699d8b5ce072a8ecab79ae69',
  analysis: '699d8b4ab4b231da1d17df1c',
  compensation: '699d8b4b74b4f373173a4c22',
  pipeline: '699d8b4bb4b231da1d17df1e',
}

// ─── Types ───────────────────────────────────────────────────
type Section = 'dashboard' | 'sourcing' | 'matching' | 'screening' | 'interviews' | 'analysis' | 'offers'
type Stage = 'sourced' | 'matched' | 'screened' | 'interview' | 'offer' | 'hired'

interface PipelineCandidate {
  id: string;
  name: string;
  headline: string;
  experience_years: number;
  skills: string[];
  current_company: string;
  location: string;
  source_url: string;
  relevance_summary: string;
  stage: Stage;
  match_score?: number;
  match_recommendation?: string;
  screening_score?: number;
  interview_score?: number;
  daysInStage: number;
  addedAt: string;
}

interface ScreeningQuestion {
  id: number;
  question: string;
  competency: string;
  difficulty: string;
  response?: string;
}

interface ScheduledInterview {
  id: string;
  candidate_name: string;
  interviewer_names: string[];
  scheduled_time: string;
  duration_minutes: number;
  meeting_link: string;
  status: string;
  emails_sent: { recipient: string; subject: string; status: string }[];
  message: string;
}

// ─── Helpers ─────────────────────────────────────────────────
function parseAgentData(result: any): any {
  let data = result?.response?.result;
  if (typeof data === 'string') {
    try { data = JSON.parse(data); } catch { /* keep as string */ }
  }
  return data;
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 15);
}

function formatCurrency(n: number | undefined | null): string {
  if (n == null || isNaN(n)) return '$0';
  return '$' + n.toLocaleString();
}

function getScoreColor(score: number): string {
  if (score >= 80) return 'hsl(173, 58%, 39%)';
  if (score >= 60) return 'hsl(43, 74%, 66%)';
  return 'hsl(12, 76%, 61%)';
}

function getRecBadgeColor(rec: string): { bg: string; text: string } {
  const r = (rec ?? '').toLowerCase();
  if (r.includes('strong hire') || r.includes('strongly recommend')) return { bg: 'bg-green-100', text: 'text-green-800' };
  if (r.includes('hire') || r.includes('recommend')) return { bg: 'bg-blue-100', text: 'text-blue-800' };
  if (r.includes('maybe') || r.includes('consider')) return { bg: 'bg-yellow-100', text: 'text-yellow-800' };
  if (r.includes('no') || r.includes('reject')) return { bg: 'bg-red-100', text: 'text-red-800' };
  return { bg: 'bg-gray-100', text: 'text-gray-800' };
}

function renderMarkdown(text: string) {
  if (!text) return null;
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>;
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>;
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>;
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>;
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>;
        if (!line.trim()) return <div key={i} className="h-1" />;
        return <p key={i} className="text-sm">{formatInline(line)}</p>;
      })}
    </div>
  );
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g);
  if (parts.length === 1) return text;
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part);
}

// ─── Sample Data ─────────────────────────────────────────────
const SAMPLE_CANDIDATES: PipelineCandidate[] = [
  { id: 's1', name: 'Priya Sharma', headline: 'Senior Software Engineer at Google', experience_years: 8, skills: ['React', 'Node.js', 'TypeScript', 'AWS'], current_company: 'Google', location: 'San Francisco, CA', source_url: 'https://linkedin.com', relevance_summary: 'Strong full-stack background with leadership experience', stage: 'sourced', match_score: 92, daysInStage: 2, addedAt: '2026-02-22' },
  { id: 's2', name: 'James Chen', headline: 'Full Stack Developer at Meta', experience_years: 6, skills: ['Python', 'React', 'PostgreSQL', 'Docker'], current_company: 'Meta', location: 'Seattle, WA', source_url: 'https://linkedin.com', relevance_summary: 'Experienced in large-scale distributed systems', stage: 'matched', match_score: 87, match_recommendation: 'Strong Match', daysInStage: 3, addedAt: '2026-02-21' },
  { id: 's3', name: 'Sarah Martinez', headline: 'Lead Engineer at Stripe', experience_years: 10, skills: ['Go', 'React', 'Kubernetes', 'GraphQL'], current_company: 'Stripe', location: 'New York, NY', source_url: 'https://linkedin.com', relevance_summary: 'Payment systems expert with team leadership', stage: 'screened', match_score: 95, screening_score: 88, daysInStage: 1, addedAt: '2026-02-20' },
  { id: 's4', name: 'Alex Kim', headline: 'Staff Engineer at Netflix', experience_years: 12, skills: ['Java', 'React', 'Microservices', 'AWS'], current_company: 'Netflix', location: 'Los Angeles, CA', source_url: 'https://linkedin.com', relevance_summary: 'Streaming platform architecture specialist', stage: 'interview', match_score: 90, screening_score: 85, interview_score: 82, daysInStage: 4, addedAt: '2026-02-18' },
  { id: 's5', name: 'Emily Johnson', headline: 'Principal Engineer at Airbnb', experience_years: 14, skills: ['TypeScript', 'React', 'Node.js', 'Terraform'], current_company: 'Airbnb', location: 'Remote', source_url: 'https://linkedin.com', relevance_summary: 'Architecture and team building excellence', stage: 'offer', match_score: 96, screening_score: 92, interview_score: 94, daysInStage: 2, addedAt: '2026-02-16' },
];

// ─── ErrorBoundary ───────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm">Try again</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ─── Sub-Components ──────────────────────────────────────────

function ScoreBadge({ score, size = 'md' }: { score: number; size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'lg' ? 'w-16 h-16 text-lg' : size === 'md' ? 'w-12 h-12 text-sm' : 'w-9 h-9 text-xs';
  return (
    <div className={`${dim} rounded-full flex items-center justify-center font-semibold text-white shadow-md`} style={{ background: getScoreColor(score) }}>
      {score}
    </div>
  );
}

function MetricTile({ label, value, icon: Icon, trend, trendUp }: { label: string; value: string | number; icon: React.ElementType; trend?: string; trendUp?: boolean }) {
  return (
    <div className="bg-white/75 backdrop-blur-[16px] border border-white/20 rounded-xl shadow-md p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-muted-foreground text-sm font-medium">{label}</span>
        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
          <Icon className="w-4 h-4 text-primary" />
        </div>
      </div>
      <div className="text-2xl font-semibold tracking-tight text-foreground">{value}</div>
      {trend && (
        <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${trendUp ? 'text-green-600' : 'text-red-500'}`}>
          {trendUp ? <FiTrendingUp className="w-3 h-3" /> : <FiTrendingDown className="w-3 h-3" />}
          {trend}
        </div>
      )}
    </div>
  );
}

function GlassCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white/75 backdrop-blur-[16px] border border-white/20 rounded-xl shadow-md ${className}`}>
      {children}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="animate-pulse space-y-4 p-6">
      <div className="h-4 bg-muted rounded w-3/4" />
      <div className="h-4 bg-muted rounded w-1/2" />
      <div className="h-4 bg-muted rounded w-5/6" />
      <div className="h-4 bg-muted rounded w-2/3" />
    </div>
  );
}

function EmptyState({ icon: Icon, title, description }: { icon: React.ElementType; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
      <Icon className="w-12 h-12 mb-4 opacity-40" />
      <p className="text-lg font-medium mb-2">{title}</p>
      <p className="text-sm text-center max-w-md">{description}</p>
    </div>
  );
}

function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <FiAlertTriangle className="text-red-500 flex-shrink-0" />
        <span className="text-red-700 text-sm">{message}</span>
      </div>
      {onRetry && <button onClick={onRetry} className="text-red-600 font-medium text-sm hover:underline flex-shrink-0">Retry</button>}
    </div>
  );
}

function ProgressBar({ value, max = 100, label, color }: { value: number; max?: number; label?: string; color?: string }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  return (
    <div className="w-full">
      {label && <div className="flex justify-between text-xs mb-1"><span className="text-muted-foreground">{label}</span><span className="font-medium">{value}/{max}</span></div>}
      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color || getScoreColor(pct) }} />
      </div>
    </div>
  );
}

function StatusMessage({ message, type }: { message: string; type: 'success' | 'error' | 'info' }) {
  const styles = { success: 'bg-green-50 border-green-200 text-green-800', error: 'bg-red-50 border-red-200 text-red-800', info: 'bg-blue-50 border-blue-200 text-blue-800' };
  const icons = { success: FiCheckCircle, error: FiXCircle, info: FiActivity };
  const Ic = icons[type];
  return (
    <div className={`${styles[type]} border rounded-xl p-3 flex items-center gap-2 text-sm`}>
      <Ic className="w-4 h-4 flex-shrink-0" />
      {message}
    </div>
  );
}

// ─── Dashboard Screen ────────────────────────────────────────
function DashboardScreen({ candidates, sampleMode, pipelineInsights, setPipelineInsights, pipelineLoading, setPipelineLoading, pipelineError, setPipelineError, activeAgentId, setActiveAgentId }: {
  candidates: PipelineCandidate[];
  sampleMode: boolean;
  pipelineInsights: any;
  setPipelineInsights: (d: any) => void;
  pipelineLoading: boolean;
  setPipelineLoading: (b: boolean) => void;
  pipelineError: string;
  setPipelineError: (s: string) => void;
  activeAgentId: string;
  setActiveAgentId: (s: string) => void;
}) {
  const [insightsExpanded, setInsightsExpanded] = useState(false);
  const stages: Stage[] = ['sourced', 'matched', 'screened', 'interview', 'offer', 'hired'];
  const stageLabels: Record<Stage, string> = { sourced: 'Sourced', matched: 'Matched', screened: 'Screened', interview: 'Interview', offer: 'Offer', hired: 'Hired' };
  const stageColors: Record<Stage, string> = { sourced: 'hsl(197, 37%, 24%)', matched: 'hsl(173, 58%, 39%)', screened: 'hsl(43, 74%, 66%)', interview: 'hsl(12, 76%, 61%)', offer: 'hsl(27, 87%, 67%)', hired: 'hsl(173, 58%, 39%)' };

  const handleGenerateInsights = async () => {
    setPipelineLoading(true);
    setPipelineError('');
    setActiveAgentId(AGENT_IDS.pipeline);
    const stageCounts = stages.map(s => `${stageLabels[s]}: ${candidates.filter(c => c.stage === s).length}`).join(', ');
    const msg = `Analyze the following hiring pipeline data for a Senior Full Stack Developer role. Current pipeline: ${stageCounts}. Total candidates: ${candidates.length}. Average days in pipeline: ${candidates.length > 0 ? Math.round(candidates.reduce((a, c) => a + c.daysInStage, 0) / candidates.length) : 0}. Please provide funnel analytics, bottleneck analysis, time-to-hire metrics, pipeline health score, and actionable recommendations.`;
    try {
      const result = await callAIAgent(msg, AGENT_IDS.pipeline);
      if (result.success) {
        setPipelineInsights(parseAgentData(result));
        setInsightsExpanded(true);
      } else {
        setPipelineError(result.error || 'Failed to generate insights');
      }
    } catch (e: any) {
      setPipelineError(e?.message || 'Network error');
    }
    setActiveAgentId('');
    setPipelineLoading(false);
  };

  const totalCandidates = candidates.length;
  const interviewsThisWeek = candidates.filter(c => c.stage === 'interview').length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">Pipeline Dashboard</h2>
        <button onClick={handleGenerateInsights} disabled={pipelineLoading} className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50">
          {pipelineLoading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiActivity className="w-4 h-4" />}
          {pipelineLoading ? 'Generating...' : 'Generate Insights'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricTile label="Open Roles" value={sampleMode ? 3 : 1} icon={FiBriefcase} trend={sampleMode ? '+1 this week' : undefined} trendUp />
        <MetricTile label="Active Candidates" value={totalCandidates} icon={FiUsers} trend={totalCandidates > 0 ? `${totalCandidates} in pipeline` : undefined} trendUp={totalCandidates > 0} />
        <MetricTile label="Avg Time-to-Hire" value={sampleMode ? '18 days' : '--'} icon={FiClock} trend={sampleMode ? '-3 days vs last month' : undefined} trendUp />
        <MetricTile label="Interviews This Week" value={interviewsThisWeek} icon={FiCalendar} trend={interviewsThisWeek > 0 ? `${interviewsThisWeek} scheduled` : undefined} trendUp={interviewsThisWeek > 0} />
      </div>

      <GlassCard className="p-6">
        <h3 className="text-base font-semibold mb-4 tracking-tight">Candidate Pipeline</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {stages.map(stage => {
            const stageCandidates = candidates.filter(c => c.stage === stage);
            return (
              <div key={stage} className="bg-muted/50 rounded-xl p-3 min-h-[180px]">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: stageColors[stage] }}>{stageLabels[stage]}</span>
                  <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-semibold flex items-center justify-center">{stageCandidates.length}</span>
                </div>
                <div className="space-y-2">
                  {stageCandidates.map(c => (
                    <div key={c.id} className="bg-white/80 backdrop-blur-sm border border-white/30 rounded-lg p-2.5 shadow-sm">
                      <p className="text-xs font-semibold truncate">{c.name}</p>
                      <p className="text-[10px] text-muted-foreground truncate mt-0.5">{c.headline}</p>
                      <div className="flex items-center justify-between mt-2">
                        {c.match_score != null && <ScoreBadge score={c.match_score} size="sm" />}
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1"><FiClock className="w-2.5 h-2.5" />{c.daysInStage}d</span>
                      </div>
                    </div>
                  ))}
                  {stageCandidates.length === 0 && <p className="text-[10px] text-muted-foreground text-center py-4 italic">No candidates</p>}
                </div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {pipelineError && <ErrorBanner message={pipelineError} onRetry={handleGenerateInsights} />}

      {pipelineInsights && (
        <GlassCard className="p-6">
          <button onClick={() => setInsightsExpanded(!insightsExpanded)} className="flex items-center gap-2 w-full text-left">
            {insightsExpanded ? <FiChevronDown className="w-4 h-4" /> : <FiChevronRight className="w-4 h-4" />}
            <h3 className="text-base font-semibold tracking-tight">Pipeline Insights</h3>
            {pipelineInsights?.pipeline_health_score != null && <ScoreBadge score={pipelineInsights.pipeline_health_score} size="sm" />}
          </button>
          {insightsExpanded && (
            <div className="mt-4 space-y-6">
              {pipelineInsights?.summary && (
                <div className="p-4 bg-muted/40 rounded-xl">
                  {renderMarkdown(pipelineInsights.summary)}
                </div>
              )}

              {pipelineInsights?.time_to_hire && (
                <div>
                  <h4 className="text-sm font-semibold mb-3">Time to Hire</h4>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                      { l: 'Average', v: pipelineInsights.time_to_hire.average_days },
                      { l: 'Median', v: pipelineInsights.time_to_hire.median_days },
                      { l: 'Fastest', v: pipelineInsights.time_to_hire.fastest_days },
                      { l: 'Slowest', v: pipelineInsights.time_to_hire.slowest_days },
                    ].map(m => (
                      <div key={m.l} className="bg-white/60 rounded-lg p-3 text-center">
                        <div className="text-lg font-semibold">{m.v ?? '--'}</div>
                        <div className="text-xs text-muted-foreground">{m.l} days</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(pipelineInsights?.funnel_analytics) && pipelineInsights.funnel_analytics.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-3">Funnel Analytics</h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left py-2 px-3 font-medium text-muted-foreground">Stage</th>
                          <th className="text-right py-2 px-3 font-medium text-muted-foreground">Count</th>
                          <th className="text-right py-2 px-3 font-medium text-muted-foreground">Conversion</th>
                          <th className="text-right py-2 px-3 font-medium text-muted-foreground">Avg Days</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pipelineInsights.funnel_analytics.map((f: any, i: number) => (
                          <tr key={i} className="border-b border-border/50">
                            <td className="py-2 px-3 font-medium">{f?.stage ?? '--'}</td>
                            <td className="py-2 px-3 text-right">{f?.count ?? 0}</td>
                            <td className="py-2 px-3 text-right">{f?.conversion_rate != null ? `${f.conversion_rate}%` : '--'}</td>
                            <td className="py-2 px-3 text-right">{f?.avg_days_in_stage ?? '--'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {Array.isArray(pipelineInsights?.bottlenecks) && pipelineInsights.bottlenecks.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-3">Bottlenecks</h4>
                  <div className="space-y-2">
                    {pipelineInsights.bottlenecks.map((b: any, i: number) => (
                      <div key={i} className="flex items-start gap-3 p-3 bg-red-50 border border-red-100 rounded-lg">
                        <FiAlertTriangle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                        <div>
                          <p className="text-sm font-medium text-red-800">{b?.stage ?? 'Unknown'}: {b?.issue ?? ''}</p>
                          <p className="text-xs text-red-600 mt-1">{b?.impact ?? ''}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(pipelineInsights?.recommendations) && pipelineInsights.recommendations.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-3">Recommendations</h4>
                  <div className="space-y-2">
                    {pipelineInsights.recommendations.map((r: any, i: number) => (
                      <div key={i} className="p-3 bg-blue-50 border border-blue-100 rounded-lg">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-blue-800">{r?.title ?? 'Recommendation'}</span>
                          {r?.priority && <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-200 text-blue-800 font-medium uppercase">{r.priority}</span>}
                        </div>
                        <p className="text-xs text-blue-700 mt-1">{r?.description ?? ''}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {pipelineInsights?.health_justification && (
                <div className="p-4 bg-muted/40 rounded-xl">
                  <h4 className="text-sm font-semibold mb-2">Health Justification</h4>
                  {renderMarkdown(pipelineInsights.health_justification)}
                </div>
              )}
            </div>
          )}
        </GlassCard>
      )}
    </div>
  );
}

// ─── Sourcing Screen ─────────────────────────────────────────
function SourcingScreen({ candidates, setCandidates, sampleMode, activeAgentId, setActiveAgentId }: {
  candidates: PipelineCandidate[];
  setCandidates: React.Dispatch<React.SetStateAction<PipelineCandidate[]>>;
  sampleMode: boolean;
  activeAgentId: string;
  setActiveAgentId: (s: string) => void;
}) {
  const [jobDesc, setJobDesc] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [location, setLocation] = useState('');
  const [experienceLevel, setExperienceLevel] = useState('Senior');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sourcingResults, setSourcingResults] = useState<any>(null);
  const [approvedIds, setApprovedIds] = useState<Set<string>>(new Set());
  const [rejectedIds, setRejectedIds] = useState<Set<string>>(new Set());

  const handleSource = async () => {
    if (!jobDesc.trim()) { setError('Please enter a job description'); return; }
    setLoading(true); setError(''); setSourcingResults(null);
    setActiveAgentId(AGENT_IDS.sourcing);
    const msg = `Source candidates for this role:\nTitle: ${jobTitle || 'Senior Full Stack Developer'}\nDepartment: ${department || 'Engineering'}\nLocation: ${location || 'Remote'}\nExperience Level: ${experienceLevel}\n\nJob Description:\n${jobDesc}`;
    try {
      const result = await callAIAgent(msg, AGENT_IDS.sourcing);
      if (result.success) {
        setSourcingResults(parseAgentData(result));
      } else {
        setError(result.error || 'Failed to source candidates');
      }
    } catch (e: any) { setError(e?.message || 'Network error'); }
    setActiveAgentId(''); setLoading(false);
  };

  const handleApprove = (candidate: any, idx: number) => {
    const cid = `src-${idx}`;
    if (approvedIds.has(cid)) return;
    setApprovedIds(prev => new Set(prev).add(cid));
    const newCandidate: PipelineCandidate = {
      id: generateId(),
      name: candidate?.name ?? 'Unknown',
      headline: candidate?.headline ?? '',
      experience_years: candidate?.experience_years ?? 0,
      skills: Array.isArray(candidate?.skills) ? candidate.skills : [],
      current_company: candidate?.current_company ?? '',
      location: candidate?.location ?? '',
      source_url: candidate?.source_url ?? '',
      relevance_summary: candidate?.relevance_summary ?? '',
      stage: 'sourced',
      daysInStage: 0,
      addedAt: new Date().toISOString().split('T')[0],
    };
    setCandidates(prev => [...prev, newCandidate]);
  };

  const handleReject = (idx: number) => {
    const cid = `src-${idx}`;
    setRejectedIds(prev => new Set(prev).add(cid));
  };

  const resultCandidates = Array.isArray(sourcingResults?.candidates) ? sourcingResults.candidates : [];

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold tracking-tight">Candidate Sourcing</h2>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <GlassCard className="p-5 space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground block mb-1.5">Job Title</label>
              <input type="text" value={jobTitle} onChange={e => setJobTitle(e.target.value)} placeholder="e.g. Senior Full Stack Developer" className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground block mb-1.5">Department</label>
                <input type="text" value={department} onChange={e => setDepartment(e.target.value)} placeholder="Engineering" className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground block mb-1.5">Location</label>
                <input type="text" value={location} onChange={e => setLocation(e.target.value)} placeholder="Remote / City" className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground block mb-1.5">Experience Level</label>
              <select value={experienceLevel} onChange={e => setExperienceLevel(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
                <option>Junior</option><option>Mid-Level</option><option>Senior</option><option>Staff</option><option>Principal</option><option>Lead</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground block mb-1.5">Job Description *</label>
              <textarea value={jobDesc} onChange={e => setJobDesc(e.target.value)} rows={8} placeholder="Paste the full job description here..." className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none" />
            </div>
            <button onClick={handleSource} disabled={loading || !jobDesc.trim()} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50">
              {loading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiSearch className="w-4 h-4" />}
              {loading ? 'Sourcing...' : 'Source Candidates'}
            </button>
          </GlassCard>
        </div>

        <div className="lg:col-span-3">
          {error && <ErrorBanner message={error} onRetry={handleSource} />}
          {loading && <GlassCard><LoadingSkeleton /></GlassCard>}
          {!loading && !sourcingResults && !error && (
            <GlassCard className="p-6">
              <EmptyState icon={FiSearch} title="No results yet" description="Enter a job description and click Source Candidates to find matching professionals." />
            </GlassCard>
          )}
          {sourcingResults && (
            <GlassCard className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold">Results ({sourcingResults?.total_found ?? resultCandidates.length} found)</h3>
              </div>
              {sourcingResults?.search_summary && (
                <div className="mb-4 p-3 bg-muted/40 rounded-xl text-sm">{renderMarkdown(sourcingResults.search_summary)}</div>
              )}
              {resultCandidates.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No candidates found. Try adjusting the job description.</p>}
              <div className="space-y-3">
                {resultCandidates.map((c: any, i: number) => {
                  const cid = `src-${i}`;
                  const isApproved = approvedIds.has(cid);
                  const isRejected = rejectedIds.has(cid);
                  return (
                    <div key={i} className={`p-4 rounded-xl border ${isApproved ? 'border-green-200 bg-green-50/50' : isRejected ? 'border-red-200 bg-red-50/50 opacity-60' : 'border-border bg-white/40'}`}>
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-semibold truncate">{c?.name ?? 'Unknown'}</h4>
                            {isApproved && <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-medium">Approved</span>}
                            {isRejected && <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-medium">Rejected</span>}
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">{c?.headline ?? ''}</p>
                          <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                            {c?.experience_years != null && <span className="flex items-center gap-1"><FiAward className="w-3 h-3" />{c.experience_years} yrs</span>}
                            {c?.current_company && <span className="flex items-center gap-1"><FiBriefcase className="w-3 h-3" />{c.current_company}</span>}
                            {c?.location && <span className="flex items-center gap-1"><FiMapPin className="w-3 h-3" />{c.location}</span>}
                          </div>
                          <div className="flex flex-wrap gap-1 mt-2">
                            {Array.isArray(c?.skills) && c.skills.slice(0, 6).map((s: string, si: number) => (
                              <span key={si} className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">{s}</span>
                            ))}
                          </div>
                          {c?.relevance_summary && <p className="text-xs text-muted-foreground mt-2 italic">{c.relevance_summary}</p>}
                        </div>
                        <div className="flex items-center gap-1 ml-3 flex-shrink-0">
                          {!isApproved && !isRejected && (
                            <>
                              <button onClick={() => handleApprove(c, i)} className="p-2 rounded-lg hover:bg-green-100 text-green-600 transition-colors" title="Approve"><FiCheck className="w-4 h-4" /></button>
                              <button onClick={() => handleReject(i)} className="p-2 rounded-lg hover:bg-red-100 text-red-600 transition-colors" title="Reject"><FiX className="w-4 h-4" /></button>
                            </>
                          )}
                          {c?.source_url && <a href={c.source_url} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg hover:bg-muted text-muted-foreground transition-colors" title="View Profile"><FiExternalLink className="w-4 h-4" /></a>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Matching Screen ─────────────────────────────────────────
function MatchingScreen({ candidates, setCandidates, sampleMode, activeAgentId, setActiveAgentId }: {
  candidates: PipelineCandidate[];
  setCandidates: React.Dispatch<React.SetStateAction<PipelineCandidate[]>>;
  sampleMode: boolean;
  activeAgentId: string;
  setActiveAgentId: (s: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [matchResults, setMatchResults] = useState<any>(null);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const sourcedCandidates = candidates.filter(c => c.stage === 'sourced');

  const handleMatch = async () => {
    if (sourcedCandidates.length === 0) { setError('No sourced candidates to match. Go to Sourcing first.'); return; }
    setLoading(true); setError(''); setMatchResults(null);
    setActiveAgentId(AGENT_IDS.matching);
    const candidateList = sourcedCandidates.map(c => `- ${c.name}: ${c.headline}, ${c.experience_years} years, Skills: ${c.skills.join(', ')}`).join('\n');
    const msg = `Match and rank these candidates against the Senior Full Stack Developer role.\n\nJob Requirements: 5+ years experience, React, Node.js, TypeScript, cloud services, system design.\n\nCandidates:\n${candidateList}`;
    try {
      const result = await callAIAgent(msg, AGENT_IDS.matching);
      if (result.success) {
        const data = parseAgentData(result);
        setMatchResults(data);
        const ranked = Array.isArray(data?.ranked_candidates) ? data.ranked_candidates : [];
        ranked.forEach((rc: any) => {
          setCandidates(prev => prev.map(c => {
            if (c.stage === 'sourced' && c.name.toLowerCase() === (rc?.name ?? '').toLowerCase()) {
              return { ...c, stage: 'matched' as Stage, match_score: rc?.match_score ?? 0, match_recommendation: rc?.recommendation ?? '', daysInStage: 0 };
            }
            return c;
          }));
        });
      } else { setError(result.error || 'Failed to match candidates'); }
    } catch (e: any) { setError(e?.message || 'Network error'); }
    setActiveAgentId(''); setLoading(false);
  };

  const handleMoveToScreening = () => {
    setCandidates(prev => prev.map(c => {
      if (selectedIds.has(c.id) && c.stage === 'matched') {
        return { ...c, stage: 'screened' as Stage, daysInStage: 0 };
      }
      return c;
    }));
    setSelectedIds(new Set());
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const rankedCandidates = Array.isArray(matchResults?.ranked_candidates) ? matchResults.ranked_candidates : [];
  const matchedCandidates = candidates.filter(c => c.stage === 'matched');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">Candidate Matching</h2>
        <div className="flex items-center gap-3">
          {selectedIds.size > 0 && (
            <button onClick={handleMoveToScreening} className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-medium hover:opacity-90 transition-opacity">
              <FiArrowRight className="w-4 h-4" />Move to Screening ({selectedIds.size})
            </button>
          )}
          <button onClick={handleMatch} disabled={loading || sourcedCandidates.length === 0} className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50">
            {loading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiTarget className="w-4 h-4" />}
            {loading ? 'Matching...' : 'Match Candidates'}
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={handleMatch} />}
      {loading && <GlassCard><LoadingSkeleton /></GlassCard>}

      {matchResults && (
        <GlassCard className="p-5">
          {matchResults?.pool_summary && (
            <div className="mb-4 p-3 bg-muted/40 rounded-xl text-sm">{renderMarkdown(matchResults.pool_summary)}</div>
          )}
          {matchResults?.average_score != null && (
            <div className="mb-4 flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Average Score:</span>
              <ScoreBadge score={Math.round(matchResults.average_score)} size="sm" />
            </div>
          )}
          <div className="space-y-3">
            {rankedCandidates.map((rc: any, i: number) => {
              const matchedC = matchedCandidates.find(c => c.name.toLowerCase() === (rc?.name ?? '').toLowerCase());
              const isExpanded = expandedIdx === i;
              return (
                <div key={i} className="border border-border rounded-xl overflow-hidden">
                  <div className="p-4 flex items-center gap-4 bg-white/40">
                    {matchedC && (
                      <input type="checkbox" checked={selectedIds.has(matchedC.id)} onChange={() => toggleSelect(matchedC.id)} className="w-4 h-4 rounded border-border" />
                    )}
                    <span className="w-8 h-8 rounded-full bg-primary/10 text-primary text-sm font-semibold flex items-center justify-center">#{i + 1}</span>
                    <ScoreBadge score={rc?.match_score ?? 0} size="md" />
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-semibold">{rc?.name ?? 'Unknown'}</h4>
                      {rc?.recommendation && (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${getRecBadgeColor(rc.recommendation).bg} ${getRecBadgeColor(rc.recommendation).text}`}>{rc.recommendation}</span>
                      )}
                    </div>
                    <button onClick={() => setExpandedIdx(isExpanded ? null : i)} className="p-2 rounded-lg hover:bg-muted transition-colors">
                      {isExpanded ? <FiChevronDown className="w-4 h-4" /> : <FiChevronRight className="w-4 h-4" />}
                    </button>
                  </div>
                  {isExpanded && (
                    <div className="p-4 border-t border-border/50 bg-muted/20 space-y-3">
                      {rc?.rationale && <div><h5 className="text-xs font-semibold mb-1">Rationale</h5><p className="text-sm text-muted-foreground">{rc.rationale}</p></div>}
                      {Array.isArray(rc?.strengths) && rc.strengths.length > 0 && (
                        <div><h5 className="text-xs font-semibold mb-1">Strengths</h5>
                          <ul className="space-y-1">{rc.strengths.map((s: string, si: number) => (
                            <li key={si} className="text-sm flex items-center gap-2"><FiCheck className="w-3 h-3 text-green-600 flex-shrink-0" />{s}</li>
                          ))}</ul>
                        </div>
                      )}
                      {Array.isArray(rc?.gaps) && rc.gaps.length > 0 && (
                        <div><h5 className="text-xs font-semibold mb-1">Gaps</h5>
                          <ul className="space-y-1">{rc.gaps.map((g: string, gi: number) => (
                            <li key={gi} className="text-sm flex items-center gap-2"><FiAlertTriangle className="w-3 h-3 text-yellow-600 flex-shrink-0" />{g}</li>
                          ))}</ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </GlassCard>
      )}

      {!loading && !matchResults && !error && (
        <GlassCard className="p-6">
          <EmptyState icon={FiTarget} title="Ready to match" description={sourcedCandidates.length > 0 ? `${sourcedCandidates.length} sourced candidate(s) ready for matching. Click Match Candidates to rank them.` : 'Source candidates first, then come here to match and rank them against the job requirements.'} />
        </GlassCard>
      )}
    </div>
  );
}

// ─── Screening Screen ────────────────────────────────────────
function ScreeningScreen({ candidates, setCandidates, sampleMode, activeAgentId, setActiveAgentId }: {
  candidates: PipelineCandidate[];
  setCandidates: React.Dispatch<React.SetStateAction<PipelineCandidate[]>>;
  sampleMode: boolean;
  activeAgentId: string;
  setActiveAgentId: (s: string) => void;
}) {
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>(null);
  const [questions, setQuestions] = useState<ScreeningQuestion[]>([]);
  const [evaluation, setEvaluation] = useState<any>(null);
  const [genLoading, setGenLoading] = useState(false);
  const [evalLoading, setEvalLoading] = useState(false);
  const [error, setError] = useState('');
  const [screeningTab, setScreeningTab] = useState<'pending' | 'completed'>('pending');

  const screenedCandidates = candidates.filter(c => c.stage === 'screened' || c.stage === 'matched');
  const pendingCandidates = screenedCandidates.filter(c => !c.screening_score);
  const completedCandidates = candidates.filter(c => c.screening_score != null && c.screening_score > 0);
  const selected = candidates.find(c => c.id === selectedCandidate);

  const handleGenerateQuestions = async () => {
    if (!selected) return;
    setGenLoading(true); setError(''); setQuestions([]); setEvaluation(null);
    setActiveAgentId(AGENT_IDS.evaluation);
    const msg = `GENERATE: Generate screening questions for this candidate.\n\nRole: Senior Full Stack Developer\nCandidate: ${selected.name}\nHeadline: ${selected.headline}\nExperience: ${selected.experience_years} years\nSkills: ${selected.skills.join(', ')}\nCompany: ${selected.current_company}`;
    try {
      const result = await callAIAgent(msg, AGENT_IDS.evaluation);
      if (result.success) {
        const data = parseAgentData(result);
        const qs = Array.isArray(data?.questions) ? data.questions : [];
        setQuestions(qs.map((q: any) => ({ id: q?.id ?? 0, question: q?.question ?? '', competency: q?.competency ?? '', difficulty: q?.difficulty ?? '', response: '' })));
      } else { setError(result.error || 'Failed to generate questions'); }
    } catch (e: any) { setError(e?.message || 'Network error'); }
    setActiveAgentId(''); setGenLoading(false);
  };

  const handleEvaluate = async () => {
    if (questions.length === 0) return;
    setEvalLoading(true); setError(''); setEvaluation(null);
    setActiveAgentId(AGENT_IDS.evaluation);
    const qaList = questions.map((q, i) => `Q${i + 1} (${q.competency}, ${q.difficulty}): ${q.question}\nA${i + 1}: ${q.response || 'No response provided'}`).join('\n\n');
    const msg = `EVALUATE: Evaluate these candidate responses.\n\nCandidate: ${selected?.name ?? 'Unknown'}\nRole: Senior Full Stack Developer\n\n${qaList}`;
    try {
      const result = await callAIAgent(msg, AGENT_IDS.evaluation);
      if (result.success) {
        const data = parseAgentData(result);
        setEvaluation(data?.evaluation ?? data);
        const score = data?.evaluation?.overall_score ?? data?.overall_score ?? 0;
        if (selectedCandidate && score > 0) {
          setCandidates(prev => prev.map(c => c.id === selectedCandidate ? { ...c, screening_score: score, stage: 'screened' as Stage, daysInStage: 0 } : c));
        }
      } else { setError(result.error || 'Failed to evaluate'); }
    } catch (e: any) { setError(e?.message || 'Network error'); }
    setActiveAgentId(''); setEvalLoading(false);
  };

  const updateResponse = (idx: number, val: string) => {
    setQuestions(prev => prev.map((q, i) => i === idx ? { ...q, response: val } : q));
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold tracking-tight">Candidate Screening</h2>
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1">
          <GlassCard className="p-4">
            <div className="flex gap-2 mb-3">
              <button onClick={() => setScreeningTab('pending')} className={`flex-1 text-xs py-1.5 rounded-lg font-medium transition-colors ${screeningTab === 'pending' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}>Pending</button>
              <button onClick={() => setScreeningTab('completed')} className={`flex-1 text-xs py-1.5 rounded-lg font-medium transition-colors ${screeningTab === 'completed' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}>Done</button>
            </div>
            <div className="space-y-2">
              {(screeningTab === 'pending' ? pendingCandidates : completedCandidates).map(c => (
                <button key={c.id} onClick={() => { setSelectedCandidate(c.id); setQuestions([]); setEvaluation(null); setError(''); }} className={`w-full text-left p-3 rounded-lg transition-colors ${selectedCandidate === c.id ? 'bg-primary/10 border border-primary/30' : 'hover:bg-muted/50 border border-transparent'}`}>
                  <p className="text-sm font-medium truncate">{c.name}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{c.headline}</p>
                  {c.screening_score != null && c.screening_score > 0 && <div className="mt-1"><ScoreBadge score={c.screening_score} size="sm" /></div>}
                </button>
              ))}
              {(screeningTab === 'pending' ? pendingCandidates : completedCandidates).length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">No candidates</p>
              )}
            </div>
          </GlassCard>
        </div>

        <div className="lg:col-span-3 space-y-4">
          {error && <ErrorBanner message={error} />}
          {!selected && (
            <GlassCard className="p-6">
              <EmptyState icon={FiClipboard} title="Select a candidate" description="Choose a candidate from the left panel to begin screening." />
            </GlassCard>
          )}
          {selected && questions.length === 0 && !evaluation && (
            <GlassCard className="p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center"><FiUser className="w-5 h-5 text-primary" /></div>
                <div>
                  <h3 className="text-sm font-semibold">{selected.name}</h3>
                  <p className="text-xs text-muted-foreground">{selected.headline}</p>
                </div>
              </div>
              <button onClick={handleGenerateQuestions} disabled={genLoading} className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90 disabled:opacity-50">
                {genLoading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiClipboard className="w-4 h-4" />}
                {genLoading ? 'Generating Questions...' : 'Start Screening'}
              </button>
              {genLoading && <div className="mt-4"><LoadingSkeleton /></div>}
            </GlassCard>
          )}
          {questions.length > 0 && (
            <GlassCard className="p-5 space-y-4">
              <h3 className="text-sm font-semibold">Screening Questions for {selected?.name}</h3>
              {questions.map((q, i) => (
                <div key={i} className="p-4 border border-border/50 rounded-xl bg-white/30">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">{q.competency}</span>
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{q.difficulty}</span>
                  </div>
                  <p className="text-sm font-medium mb-2">{q.question}</p>
                  <textarea value={q.response || ''} onChange={e => updateResponse(i, e.target.value)} rows={3} placeholder="Enter candidate response..." className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none" />
                </div>
              ))}
              <button onClick={handleEvaluate} disabled={evalLoading} className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90 disabled:opacity-50">
                {evalLoading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiSend className="w-4 h-4" />}
                {evalLoading ? 'Evaluating...' : 'Evaluate Responses'}
              </button>
              {evalLoading && <LoadingSkeleton />}
            </GlassCard>
          )}
          {evaluation && (
            <GlassCard className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Evaluation Results</h3>
                <ScoreBadge score={evaluation?.overall_score ?? 0} size="lg" />
              </div>
              {evaluation?.recommendation && (
                <span className={`text-xs px-2 py-1 rounded font-medium ${getRecBadgeColor(evaluation.recommendation).bg} ${getRecBadgeColor(evaluation.recommendation).text}`}>{evaluation.recommendation}</span>
              )}
              {evaluation?.summary && <div className="p-3 bg-muted/40 rounded-xl">{renderMarkdown(evaluation.summary)}</div>}
              {Array.isArray(evaluation?.competency_scores) && evaluation.competency_scores.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold">Competency Scores</h4>
                  {evaluation.competency_scores.map((cs: any, i: number) => (
                    <div key={i}>
                      <ProgressBar value={cs?.score ?? 0} max={10} label={cs?.competency ?? `Competency ${i + 1}`} />
                      {cs?.feedback && <p className="text-xs text-muted-foreground mt-1">{cs.feedback}</p>}
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Interviews Screen ───────────────────────────────────────
function InterviewsScreen({ candidates, setCandidates, sampleMode, activeAgentId, setActiveAgentId }: {
  candidates: PipelineCandidate[];
  setCandidates: React.Dispatch<React.SetStateAction<PipelineCandidate[]>>;
  sampleMode: boolean;
  activeAgentId: string;
  setActiveAgentId: (s: string) => void;
}) {
  const [form, setForm] = useState({ candidateId: '', candidateEmail: '', interviewerEmails: '', startDate: '', endDate: '', duration: '60', note: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [scheduledInterviews, setScheduledInterviews] = useState<ScheduledInterview[]>([]);
  const [lastResult, setLastResult] = useState<any>(null);

  const screenedCandidates = candidates.filter(c => c.stage === 'screened' || c.stage === 'matched');

  const handleSchedule = async () => {
    const cand = candidates.find(c => c.id === form.candidateId);
    if (!cand) { setError('Please select a candidate'); return; }
    if (!form.interviewerEmails.trim()) { setError('Please enter interviewer email(s)'); return; }
    if (!form.candidateEmail.trim()) { setError('Please enter candidate email'); return; }
    setLoading(true); setError(''); setLastResult(null);
    setActiveAgentId(AGENT_IDS.scheduler);
    const msg = `Schedule an interview with the following details:\nCandidate: ${cand.name} (${form.candidateEmail})\nInterviewers: ${form.interviewerEmails}\nPreferred dates: ${form.startDate || 'next available'} to ${form.endDate || 'within a week'}\nDuration: ${form.duration} minutes\nRole: Senior Full Stack Developer\n${form.note ? `Additional notes: ${form.note}` : ''}`;
    try {
      const result = await callAIAgent(msg, AGENT_IDS.scheduler);
      if (result.success) {
        const data = parseAgentData(result);
        setLastResult(data);
        const details = data?.interview_details;
        if (details) {
          const interview: ScheduledInterview = {
            id: generateId(),
            candidate_name: details?.candidate_name ?? cand.name,
            interviewer_names: Array.isArray(details?.interviewer_names) ? details.interviewer_names : [form.interviewerEmails],
            scheduled_time: details?.scheduled_time ?? 'TBD',
            duration_minutes: details?.duration_minutes ?? parseInt(form.duration),
            meeting_link: details?.meeting_link ?? '',
            status: details?.status ?? 'Pending',
            emails_sent: Array.isArray(data?.emails_sent) ? data.emails_sent : [],
            message: data?.message ?? '',
          };
          setScheduledInterviews(prev => [...prev, interview]);
          setCandidates(prev => prev.map(c => c.id === form.candidateId ? { ...c, stage: 'interview' as Stage, daysInStage: 0 } : c));
        }
        setForm({ candidateId: '', candidateEmail: '', interviewerEmails: '', startDate: '', endDate: '', duration: '60', note: '' });
      } else { setError(result.error || 'Failed to schedule'); }
    } catch (e: any) { setError(e?.message || 'Network error'); }
    setActiveAgentId(''); setLoading(false);
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold tracking-tight">Interview Scheduling</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard className="p-5 space-y-4">
          <h3 className="text-sm font-semibold">Schedule New Interview</h3>
          <div>
            <label className="text-sm font-medium block mb-1.5">Candidate *</label>
            <select value={form.candidateId} onChange={e => setForm(prev => ({ ...prev, candidateId: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
              <option value="">Select candidate...</option>
              {screenedCandidates.map(c => <option key={c.id} value={c.id}>{c.name} - {c.headline}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium block mb-1.5">Candidate Email *</label>
            <input type="email" value={form.candidateEmail} onChange={e => setForm(prev => ({ ...prev, candidateEmail: e.target.value }))} placeholder="candidate@email.com" className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1.5">Interviewer Email(s) *</label>
            <input type="text" value={form.interviewerEmails} onChange={e => setForm(prev => ({ ...prev, interviewerEmails: e.target.value }))} placeholder="interviewer@company.com, panel@company.com" className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium block mb-1.5">Start Date</label>
              <input type="date" value={form.startDate} onChange={e => setForm(prev => ({ ...prev, startDate: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">End Date</label>
              <input type="date" value={form.endDate} onChange={e => setForm(prev => ({ ...prev, endDate: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium block mb-1.5">Duration</label>
            <select value={form.duration} onChange={e => setForm(prev => ({ ...prev, duration: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
              <option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option><option value="90">90 minutes</option>
            </select>
          </div>
          <div>
            <label className="text-sm font-medium block mb-1.5">Notes</label>
            <textarea value={form.note} onChange={e => setForm(prev => ({ ...prev, note: e.target.value }))} rows={3} placeholder="Additional notes for the interview..." className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none" />
          </div>
          {error && <ErrorBanner message={error} />}
          <button onClick={handleSchedule} disabled={loading || !form.candidateId || !form.interviewerEmails.trim() || !form.candidateEmail.trim()} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90 disabled:opacity-50">
            {loading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiCalendar className="w-4 h-4" />}
            {loading ? 'Scheduling...' : 'Schedule Interview'}
          </button>
          {loading && <LoadingSkeleton />}
        </GlassCard>

        <div className="space-y-4">
          {lastResult && (
            <GlassCard className="p-5">
              <StatusMessage message={lastResult?.action_taken ?? lastResult?.message ?? 'Interview scheduled successfully'} type="success" />
              {lastResult?.interview_details && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-2 text-sm"><FiUser className="w-4 h-4 text-muted-foreground" /><span className="font-medium">{lastResult.interview_details.candidate_name ?? '--'}</span></div>
                  <div className="flex items-center gap-2 text-sm"><FiClock className="w-4 h-4 text-muted-foreground" /><span>{lastResult.interview_details.scheduled_time ?? 'TBD'} ({lastResult.interview_details.duration_minutes ?? '--'} min)</span></div>
                  {lastResult.interview_details.meeting_link && (
                    <div className="flex items-center gap-2 text-sm"><FiExternalLink className="w-4 h-4 text-muted-foreground" /><a href={lastResult.interview_details.meeting_link} target="_blank" rel="noopener noreferrer" className="text-primary underline">{lastResult.interview_details.meeting_link}</a></div>
                  )}
                  <div className="flex items-center gap-2 text-sm">
                    <span className={`text-xs px-2 py-0.5 rounded font-medium ${lastResult.interview_details.status === 'Confirmed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>{lastResult.interview_details.status ?? 'Pending'}</span>
                  </div>
                </div>
              )}
              {Array.isArray(lastResult?.emails_sent) && lastResult.emails_sent.length > 0 && (
                <div className="mt-3">
                  <h4 className="text-xs font-semibold mb-2">Emails Sent</h4>
                  {lastResult.emails_sent.map((em: any, i: number) => (
                    <div key={i} className="flex items-center gap-2 text-xs py-1">
                      <FiCheckCircle className="w-3 h-3 text-green-600" />
                      <span className="font-medium">{em?.recipient ?? '--'}</span>
                      <span className="text-muted-foreground">{em?.subject ?? ''}</span>
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          )}

          <GlassCard className="p-5">
            <h3 className="text-sm font-semibold mb-3">Scheduled Interviews</h3>
            {scheduledInterviews.length === 0 && (
              <EmptyState icon={FiCalendar} title="No interviews scheduled" description="Fill out the form and schedule an interview to see it here." />
            )}
            <div className="space-y-3">
              {scheduledInterviews.map(iv => (
                <div key={iv.id} className="p-3 border border-border/50 rounded-xl bg-white/30">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="text-sm font-semibold">{iv.candidate_name}</h4>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${iv.status === 'Confirmed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>{iv.status}</span>
                  </div>
                  <p className="text-xs text-muted-foreground"><FiClock className="inline w-3 h-3 mr-1" />{iv.scheduled_time} - {iv.duration_minutes} min</p>
                  <p className="text-xs text-muted-foreground mt-1"><FiUsers className="inline w-3 h-3 mr-1" />{iv.interviewer_names.join(', ')}</p>
                  {iv.meeting_link && <a href={iv.meeting_link} target="_blank" rel="noopener noreferrer" className="text-xs text-primary underline mt-1 block">{iv.meeting_link}</a>}
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}

// ─── Analysis Screen ─────────────────────────────────────────
function AnalysisScreen({ candidates, setCandidates, sampleMode, activeAgentId, setActiveAgentId }: {
  candidates: PipelineCandidate[];
  setCandidates: React.Dispatch<React.SetStateAction<PipelineCandidate[]>>;
  sampleMode: boolean;
  activeAgentId: string;
  setActiveAgentId: (s: string) => void;
}) {
  const interviewCandidates = candidates.filter(c => c.stage === 'interview');
  const [selectedCandidate, setSelectedCandidate] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [analysisResult, setAnalysisResult] = useState<any>(null);

  const selected = candidates.find(c => c.id === selectedCandidate);

  const handleAnalyze = async () => {
    if (!notes.trim()) { setError('Please enter interview notes'); return; }
    setLoading(true); setError(''); setAnalysisResult(null);
    setActiveAgentId(AGENT_IDS.analysis);
    const msg = `Analyze the following interview transcript/notes for ${selected?.name ?? 'the candidate'} applying for Senior Full Stack Developer.\n\n${notes}`;
    try {
      const result = await callAIAgent(msg, AGENT_IDS.analysis);
      if (result.success) {
        const data = parseAgentData(result);
        setAnalysisResult(data);
        const score = data?.overall_score ?? 0;
        if (selectedCandidate && score > 0) {
          setCandidates(prev => prev.map(c => c.id === selectedCandidate ? { ...c, interview_score: score } : c));
        }
      } else { setError(result.error || 'Failed to analyze'); }
    } catch (e: any) { setError(e?.message || 'Network error'); }
    setActiveAgentId(''); setLoading(false);
  };

  const competencyEntries = analysisResult?.competency_scores ? Object.entries(analysisResult.competency_scores).map(([k, v]) => ({ name: k.replace(/_/g, ' ').replace(/\b\w/g, (l: string) => l.toUpperCase()), score: typeof v === 'number' ? v : 0 })) : [];

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold tracking-tight">Interview Analysis</h2>
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1">
          <GlassCard className="p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Interview Candidates</h3>
            <div className="space-y-2">
              {interviewCandidates.map(c => (
                <button key={c.id} onClick={() => { setSelectedCandidate(c.id); setAnalysisResult(null); setError(''); setNotes(''); }} className={`w-full text-left p-3 rounded-lg transition-colors ${selectedCandidate === c.id ? 'bg-primary/10 border border-primary/30' : 'hover:bg-muted/50 border border-transparent'}`}>
                  <p className="text-sm font-medium truncate">{c.name}</p>
                  <p className="text-[10px] text-muted-foreground">{c.headline}</p>
                  {c.interview_score != null && <div className="mt-1"><ScoreBadge score={c.interview_score} size="sm" /></div>}
                </button>
              ))}
              {interviewCandidates.length === 0 && <p className="text-xs text-muted-foreground text-center py-4">No interview candidates yet</p>}
            </div>
          </GlassCard>
        </div>

        <div className="lg:col-span-3 space-y-4">
          {!selected && (
            <GlassCard className="p-6"><EmptyState icon={FiBarChart2} title="Select a candidate" description="Choose a candidate from the left panel and paste interview notes to analyze." /></GlassCard>
          )}
          {selected && (
            <>
              <GlassCard className="p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center"><FiUser className="w-5 h-5 text-primary" /></div>
                  <div><h3 className="text-sm font-semibold">{selected.name}</h3><p className="text-xs text-muted-foreground">{selected.headline}</p></div>
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1.5">Interview Notes / Transcript *</label>
                  <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={10} placeholder="Paste interview notes or transcript here..." className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none" />
                </div>
                {error && <ErrorBanner message={error} />}
                <button onClick={handleAnalyze} disabled={loading || !notes.trim()} className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90 disabled:opacity-50">
                  {loading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiBarChart2 className="w-4 h-4" />}
                  {loading ? 'Analyzing...' : 'Analyze Interview'}
                </button>
                {loading && <LoadingSkeleton />}
              </GlassCard>

              {analysisResult && (
                <GlassCard className="p-5 space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold">Analysis Report</h3>
                    <ScoreBadge score={analysisResult?.overall_score ?? 0} size="lg" />
                  </div>

                  {analysisResult?.recommendation && (
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium">Recommendation:</span>
                      <span className={`text-sm px-3 py-1 rounded-full font-medium ${getRecBadgeColor(analysisResult.recommendation).bg} ${getRecBadgeColor(analysisResult.recommendation).text}`}>{analysisResult.recommendation}</span>
                    </div>
                  )}

                  {analysisResult?.overall_justification && (
                    <div className="p-3 bg-muted/40 rounded-xl">{renderMarkdown(analysisResult.overall_justification)}</div>
                  )}

                  {competencyEntries.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold">Competency Scores</h4>
                      {competencyEntries.map((ce, i) => (
                        <ProgressBar key={i} value={ce.score} max={10} label={ce.name} />
                      ))}
                    </div>
                  )}

                  {Array.isArray(analysisResult?.strengths) && analysisResult.strengths.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold mb-2">Strengths</h4>
                      <ul className="space-y-1.5">{analysisResult.strengths.map((s: string, i: number) => (
                        <li key={i} className="text-sm flex items-start gap-2"><FiCheck className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />{s}</li>
                      ))}</ul>
                    </div>
                  )}

                  {Array.isArray(analysisResult?.concerns) && analysisResult.concerns.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold mb-2">Concerns</h4>
                      <ul className="space-y-1.5">{analysisResult.concerns.map((c: string, i: number) => (
                        <li key={i} className="text-sm flex items-start gap-2"><FiAlertTriangle className="w-4 h-4 text-yellow-600 mt-0.5 flex-shrink-0" />{c}</li>
                      ))}</ul>
                    </div>
                  )}

                  {Array.isArray(analysisResult?.notable_quotes) && analysisResult.notable_quotes.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold mb-2">Notable Quotes</h4>
                      <div className="space-y-2">{analysisResult.notable_quotes.map((q: string, i: number) => (
                        <blockquote key={i} className="border-l-3 border-primary/30 pl-3 py-1 text-sm italic text-muted-foreground">{q}</blockquote>
                      ))}</div>
                    </div>
                  )}

                  {analysisResult?.recommendation_justification && (
                    <div className="p-3 bg-muted/40 rounded-xl">
                      <h4 className="text-xs font-semibold mb-1">Recommendation Justification</h4>
                      {renderMarkdown(analysisResult.recommendation_justification)}
                    </div>
                  )}
                </GlassCard>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Offers Screen ───────────────────────────────────────────
function OffersScreen({ candidates, setCandidates, sampleMode, activeAgentId, setActiveAgentId }: {
  candidates: PipelineCandidate[];
  setCandidates: React.Dispatch<React.SetStateAction<PipelineCandidate[]>>;
  sampleMode: boolean;
  activeAgentId: string;
  setActiveAgentId: (s: string) => void;
}) {
  const [form, setForm] = useState({ roleTitle: 'Senior Full Stack Developer', location: '', budgetMin: '', budgetMax: '', expectedSalary: '', includeEquity: true, candidateId: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [offerResult, setOfferResult] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  const offerCandidates = candidates.filter(c => c.stage === 'interview' || c.stage === 'screened' || c.stage === 'offer');
  const selectedCand = candidates.find(c => c.id === form.candidateId);

  const handleGenerate = async () => {
    setLoading(true); setError(''); setOfferResult(null);
    setActiveAgentId(AGENT_IDS.compensation);
    const candInfo = selectedCand ? `Candidate: ${selectedCand.name}, ${selectedCand.experience_years} years experience, Skills: ${selectedCand.skills.join(', ')}, Match Score: ${selectedCand.match_score ?? 'N/A'}, Interview Score: ${selectedCand.interview_score ?? 'N/A'}` : 'No specific candidate selected';
    const msg = `Generate a compensation offer strategy.\n\nRole: ${form.roleTitle}\nLocation: ${form.location || 'Remote'}\nBudget Range: ${form.budgetMin ? '$' + form.budgetMin : 'flexible'} - ${form.budgetMax ? '$' + form.budgetMax : 'flexible'}\n${form.expectedSalary ? `Candidate Expected Salary: $${form.expectedSalary}` : ''}\nInclude Equity: ${form.includeEquity ? 'Yes' : 'No'}\n${candInfo}`;
    try {
      const result = await callAIAgent(msg, AGENT_IDS.compensation);
      if (result.success) {
        const data = parseAgentData(result);
        setOfferResult(data);
        if (form.candidateId) {
          setCandidates(prev => prev.map(c => c.id === form.candidateId ? { ...c, stage: 'offer' as Stage, daysInStage: 0 } : c));
        }
      } else { setError(result.error || 'Failed to generate offer'); }
    } catch (e: any) { setError(e?.message || 'Network error'); }
    setActiveAgentId(''); setLoading(false);
  };

  const handleCopy = () => {
    if (!offerResult) return;
    const text = JSON.stringify(offerResult, null, 2);
    navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => {});
  };

  const offer = offerResult?.recommended_offer;
  const benchmark = offerResult?.market_benchmark;
  const riskLevel = offerResult?.risk_assessment?.risk_level ?? '';
  const riskColor = riskLevel.toLowerCase().includes('low') ? 'bg-green-100 text-green-800' : riskLevel.toLowerCase().includes('high') ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800';

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold tracking-tight">Compensation & Offers</h2>

      {selectedCand && (
        <GlassCard className="p-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center"><FiUser className="w-5 h-5 text-primary" /></div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold">{selectedCand.name}</h3>
              <p className="text-xs text-muted-foreground">{selectedCand.headline}</p>
            </div>
            <div className="flex items-center gap-3">
              {selectedCand.match_score != null && <div className="text-center"><div className="text-[10px] text-muted-foreground">Match</div><ScoreBadge score={selectedCand.match_score} size="sm" /></div>}
              {selectedCand.screening_score != null && <div className="text-center"><div className="text-[10px] text-muted-foreground">Screen</div><ScoreBadge score={selectedCand.screening_score} size="sm" /></div>}
              {selectedCand.interview_score != null && <div className="text-center"><div className="text-[10px] text-muted-foreground">Interview</div><ScoreBadge score={selectedCand.interview_score} size="sm" /></div>}
            </div>
          </div>
        </GlassCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <GlassCard className="p-5 space-y-4">
          <h3 className="text-sm font-semibold">Offer Parameters</h3>
          <div>
            <label className="text-sm font-medium block mb-1.5">Candidate</label>
            <select value={form.candidateId} onChange={e => setForm(prev => ({ ...prev, candidateId: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
              <option value="">Select candidate (optional)...</option>
              {offerCandidates.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium block mb-1.5">Role Title</label>
              <input type="text" value={form.roleTitle} onChange={e => setForm(prev => ({ ...prev, roleTitle: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Location</label>
              <input type="text" value={form.location} onChange={e => setForm(prev => ({ ...prev, location: e.target.value }))} placeholder="City, State" className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium block mb-1.5">Budget Min ($)</label>
              <input type="number" value={form.budgetMin} onChange={e => setForm(prev => ({ ...prev, budgetMin: e.target.value }))} placeholder="120000" className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1.5">Budget Max ($)</label>
              <input type="number" value={form.budgetMax} onChange={e => setForm(prev => ({ ...prev, budgetMax: e.target.value }))} placeholder="180000" className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium block mb-1.5">Candidate Expected Salary ($)</label>
            <input type="number" value={form.expectedSalary} onChange={e => setForm(prev => ({ ...prev, expectedSalary: e.target.value }))} placeholder="Optional" className="w-full px-3 py-2 rounded-xl border border-border bg-white/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setForm(prev => ({ ...prev, includeEquity: !prev.includeEquity }))} className={`relative w-10 h-5 rounded-full transition-colors ${form.includeEquity ? 'bg-primary' : 'bg-muted'}`}>
              <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${form.includeEquity ? 'left-5' : 'left-0.5'}`} />
            </button>
            <span className="text-sm font-medium">Include Equity</span>
          </div>
          {error && <ErrorBanner message={error} />}
          <button onClick={handleGenerate} disabled={loading} className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90 disabled:opacity-50">
            {loading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiDollarSign className="w-4 h-4" />}
            {loading ? 'Generating...' : 'Generate Offer Strategy'}
          </button>
          {loading && <LoadingSkeleton />}
        </GlassCard>

        <div className="space-y-4">
          {!offerResult && !loading && (
            <GlassCard className="p-6"><EmptyState icon={FiDollarSign} title="No offer generated" description="Fill out the parameters and generate an offer strategy to see compensation recommendations." /></GlassCard>
          )}
          {offerResult && (
            <>
              <GlassCard className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Recommended Offer</h3>
                  <button onClick={handleCopy} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-muted transition-colors">
                    <FiCopy className="w-3.5 h-3.5" />{copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                {offer && (
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-muted/40 rounded-xl p-3 text-center"><div className="text-xs text-muted-foreground mb-1">Min</div><div className="text-sm font-semibold">{formatCurrency(offer.base_salary_min)}</div></div>
                    <div className="bg-primary/10 rounded-xl p-3 text-center border border-primary/20"><div className="text-xs text-muted-foreground mb-1">Mid (Target)</div><div className="text-base font-bold text-primary">{formatCurrency(offer.base_salary_mid)}</div></div>
                    <div className="bg-muted/40 rounded-xl p-3 text-center"><div className="text-xs text-muted-foreground mb-1">Max</div><div className="text-sm font-semibold">{formatCurrency(offer.base_salary_max)}</div></div>
                  </div>
                )}
                {offer && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white/40 rounded-lg p-3"><div className="text-xs text-muted-foreground">Bonus</div><div className="text-sm font-semibold">{offer.bonus_percentage ?? 0}%</div></div>
                    <div className="bg-white/40 rounded-lg p-3"><div className="text-xs text-muted-foreground">Total Comp</div><div className="text-sm font-semibold">{formatCurrency(offer.total_comp_estimate)}</div></div>
                  </div>
                )}
                {offer?.equity_recommendation && <div className="p-3 bg-muted/40 rounded-xl"><div className="text-xs text-muted-foreground mb-1">Equity</div><p className="text-sm">{offer.equity_recommendation}</p></div>}
              </GlassCard>

              {benchmark && (
                <GlassCard className="p-5 space-y-3">
                  <h3 className="text-sm font-semibold">Market Benchmark</h3>
                  <div className="space-y-2">
                    {[
                      { l: '25th Percentile', v: benchmark.percentile_25 },
                      { l: '50th Percentile', v: benchmark.percentile_50 },
                      { l: '75th Percentile', v: benchmark.percentile_75 },
                    ].map(p => {
                      const maxVal = Math.max(benchmark.percentile_75 || 1, 1);
                      return (
                        <div key={p.l} className="flex items-center gap-3">
                          <span className="text-xs text-muted-foreground w-28 flex-shrink-0">{p.l}</span>
                          <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${(p.v / maxVal) * 100}%`, background: 'hsl(173, 58%, 39%)' }} />
                          </div>
                          <span className="text-xs font-medium w-20 text-right">{formatCurrency(p.v)}</span>
                        </div>
                      );
                    })}
                  </div>
                  {Array.isArray(benchmark?.data_sources) && benchmark.data_sources.length > 0 && (
                    <p className="text-[10px] text-muted-foreground">Sources: {benchmark.data_sources.join(', ')}</p>
                  )}
                </GlassCard>
              )}

              {Array.isArray(offerResult?.negotiation_talking_points) && offerResult.negotiation_talking_points.length > 0 && (
                <GlassCard className="p-5 space-y-2">
                  <h3 className="text-sm font-semibold">Negotiation Talking Points</h3>
                  <ol className="space-y-2">{offerResult.negotiation_talking_points.map((tp: string, i: number) => (
                    <li key={i} className="flex items-start gap-2 text-sm"><span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>{tp}</li>
                  ))}</ol>
                </GlassCard>
              )}

              {offerResult?.risk_assessment && (
                <GlassCard className="p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold">Risk Assessment</h3>
                    <span className={`text-xs px-2 py-0.5 rounded font-medium ${riskColor}`}>{riskLevel || 'Unknown'}</span>
                  </div>
                  {Array.isArray(offerResult.risk_assessment?.mitigation_strategies) && offerResult.risk_assessment.mitigation_strategies.length > 0 && (
                    <ul className="space-y-1.5">{offerResult.risk_assessment.mitigation_strategies.map((s: string, i: number) => (
                      <li key={i} className="text-sm flex items-start gap-2"><FiCheck className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />{s}</li>
                    ))}</ul>
                  )}
                </GlassCard>
              )}

              {offerResult?.summary && (
                <GlassCard className="p-5">
                  <h3 className="text-sm font-semibold mb-2">Summary</h3>
                  {renderMarkdown(offerResult.summary)}
                </GlassCard>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Agent Status Panel ──────────────────────────────────────
function AgentStatusPanel({ activeAgentId }: { activeAgentId: string }) {
  const agents = [
    { id: AGENT_IDS.sourcing, name: 'Candidate Sourcing', icon: FiSearch },
    { id: AGENT_IDS.matching, name: 'Candidate Matching', icon: FiTarget },
    { id: AGENT_IDS.evaluation, name: 'Candidate Evaluation', icon: FiClipboard },
    { id: AGENT_IDS.scheduler, name: 'Interview Scheduler', icon: FiCalendar },
    { id: AGENT_IDS.analysis, name: 'Interview Analysis', icon: FiBarChart2 },
    { id: AGENT_IDS.compensation, name: 'Compensation & Negotiation', icon: FiDollarSign },
    { id: AGENT_IDS.pipeline, name: 'Pipeline Insights', icon: FiActivity },
  ];

  return (
    <GlassCard className="p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">AI Agents</h3>
      <div className="space-y-1.5">
        {agents.map(a => (
          <div key={a.id} className="flex items-center gap-2 text-xs py-1">
            <div className={`w-2 h-2 rounded-full flex-shrink-0 ${activeAgentId === a.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
            <a.icon className="w-3 h-3 text-muted-foreground flex-shrink-0" />
            <span className={`truncate ${activeAgentId === a.id ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>{a.name}</span>
            {activeAgentId === a.id && <span className="text-[9px] px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-medium ml-auto flex-shrink-0">Active</span>}
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

// ─── Main Page ───────────────────────────────────────────────
export default function Page() {
  const [activeSection, setActiveSection] = useState<Section>('dashboard');
  const [activeRole, setActiveRole] = useState('Senior Full Stack Developer');
  const [sampleMode, setSampleMode] = useState(false);
  const [activeAgentId, setActiveAgentId] = useState('');
  const [candidates, setCandidates] = useState<PipelineCandidate[]>([]);
  const [pipelineInsights, setPipelineInsights] = useState<any>(null);
  const [pipelineLoading, setPipelineLoading] = useState(false);
  const [pipelineError, setPipelineError] = useState('');

  const displayCandidates = sampleMode && candidates.length === 0 ? SAMPLE_CANDIDATES : candidates;

  const navItems: { id: Section; label: string; icon: React.ElementType }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: FiGrid },
    { id: 'sourcing', label: 'Sourcing', icon: FiSearch },
    { id: 'matching', label: 'Matching', icon: FiTarget },
    { id: 'screening', label: 'Screening', icon: FiClipboard },
    { id: 'interviews', label: 'Interviews', icon: FiCalendar },
    { id: 'analysis', label: 'Analysis', icon: FiBarChart2 },
    { id: 'offers', label: 'Offers', icon: FiDollarSign },
  ];

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex" style={{ background: 'linear-gradient(135deg, hsl(210, 20%, 97%) 0%, hsl(220, 25%, 95%) 35%, hsl(200, 20%, 96%) 70%, hsl(230, 15%, 97%) 100%)' }}>
        {/* Sidebar */}
        <aside className="w-[260px] flex-shrink-0 border-r border-border bg-[hsl(210,40%,97%)] flex flex-col h-screen sticky top-0">
          <div className="p-5 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center">
                <FiBriefcase className="w-4.5 h-4.5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-base font-semibold tracking-tight text-foreground">TalentFlow</h1>
                <p className="text-[10px] text-muted-foreground">Recruitment Assistant</p>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {navItems.map(item => (
              <button key={item.id} onClick={() => setActiveSection(item.id)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${activeSection === item.id ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'}`}>
                <item.icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
              </button>
            ))}
          </nav>

          <div className="p-3 border-t border-border">
            <AgentStatusPanel activeAgentId={activeAgentId} />
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
          {/* Top Header */}
          <header className="h-14 flex items-center justify-between px-6 border-b border-border bg-white/60 backdrop-blur-[16px] flex-shrink-0 sticky top-0 z-10">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-muted-foreground">Active Role:</span>
              <div className="relative">
                <select value={activeRole} onChange={e => setActiveRole(e.target.value)} className="appearance-none pr-7 pl-3 py-1.5 rounded-lg border border-border bg-white/50 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30">
                  <option>Senior Full Stack Developer</option>
                  <option>Frontend Engineer</option>
                  <option>Backend Engineer</option>
                  <option>DevOps Engineer</option>
                </select>
                <FiChevronDown className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground font-medium">Sample Data</span>
                <button onClick={() => setSampleMode(!sampleMode)} className={`relative w-10 h-5 rounded-full transition-colors ${sampleMode ? 'bg-primary' : 'bg-muted'}`}>
                  <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${sampleMode ? 'left-5' : 'left-0.5'}`} />
                </button>
              </div>
              <button className="relative p-2 rounded-lg hover:bg-muted transition-colors">
                <FiBell className="w-4.5 h-4.5 text-muted-foreground" />
                {displayCandidates.length > 0 && <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500" />}
              </button>
            </div>
          </header>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-6">
            {activeSection === 'dashboard' && (
              <DashboardScreen candidates={displayCandidates} sampleMode={sampleMode} pipelineInsights={pipelineInsights} setPipelineInsights={setPipelineInsights} pipelineLoading={pipelineLoading} setPipelineLoading={setPipelineLoading} pipelineError={pipelineError} setPipelineError={setPipelineError} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
            )}
            {activeSection === 'sourcing' && (
              <SourcingScreen candidates={displayCandidates} setCandidates={setCandidates} sampleMode={sampleMode} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
            )}
            {activeSection === 'matching' && (
              <MatchingScreen candidates={displayCandidates} setCandidates={setCandidates} sampleMode={sampleMode} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
            )}
            {activeSection === 'screening' && (
              <ScreeningScreen candidates={displayCandidates} setCandidates={setCandidates} sampleMode={sampleMode} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
            )}
            {activeSection === 'interviews' && (
              <InterviewsScreen candidates={displayCandidates} setCandidates={setCandidates} sampleMode={sampleMode} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
            )}
            {activeSection === 'analysis' && (
              <AnalysisScreen candidates={displayCandidates} setCandidates={setCandidates} sampleMode={sampleMode} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
            )}
            {activeSection === 'offers' && (
              <OffersScreen candidates={displayCandidates} setCandidates={setCandidates} sampleMode={sampleMode} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
            )}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  );
}
