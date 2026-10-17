import * as fs from 'fs';
import * as path from 'path';
import { Redaction } from '../redaction';

/**
 * Represents allowable node types in the local-first context graph.
 */
export type NodeType = 'file' | 'symbol' | 'decision' | 'concept' | 'commit' | 'episode';

/**
 * Extraction confidence tier for relations in the knowledge graph.
 */
export type EdgeConfidence = 'EXTRACTED' | 'INFERRED' | 'AMBIGUOUS';

/**
 * A persistent entity node within the repository's knowledge graph.
 */
export interface GraphNode {
  /** Unique entity identifier (e.g. "file:src/index.ts", "sym:auth#login"). */
  id: string;
  /** Human-readable display label for graph visualization. */
  label: string;
  /** High-level classification of the entity. */
  type: NodeType;
  /** Associated development episode ID during which this entity was touched. */
  sourceEpisode?: string;
  /** Key-value metadata dictionary attached to this node. */
  metadata?: Record<string, any>;
  /** Unix timestamp in milliseconds when this node was logged. */
  timestamp: number;
}

/**
 * A directed relation edge connecting two entities in the knowledge graph.
 */
export interface GraphEdge {
  /** Source node identifier. */
  source: string;
  /** Target node identifier. */
  target: string;
  /** Semantic relationship descriptor (e.g. "modifies", "defines", "decided"). */
  relation: string;
  /** Origin confidence classification. */
  confidence: EdgeConfidence;
  /** Numeric confidence score ranging from 0.0 to 1.0. */
  confidenceScore: number;
  /** Associated development episode ID. */
  sourceEpisode?: string;
}

/**
 * Serializable JSON schema for the entire on-disk knowledge graph.
 */
export interface ProjectGraph {
  /** Schema version string. */
  version: string;
  /** Unix timestamp in milliseconds of last disk synchronization. */
  updatedAt: number;
  /** Collection of graph nodes. */
  nodes: GraphNode[];
  /** Collection of graph edges. */
  edges: GraphEdge[];
}

/**
 * Local file-backed storage manager for the repository's knowledge graph (.contextlens/graph.json).
 */
export class GraphStore {
  private static instances = new Map<string, GraphStore>();
  private graphPath: string;
  private graphDir: string;
  private nodeMap = new Map<string, GraphNode>();
  private edgeSet = new Set<string>();
  private graph: ProjectGraph = {
    version: '1.0.0',
    updatedAt: Date.now(),
    nodes: [],
    edges: []
  };

  private constructor(private workspaceRoot: string) {
    this.graphDir = path.join(workspaceRoot, '.contextlens');
    this.graphPath = path.join(this.graphDir, 'graph.json');
    this.ensureDirectoryAndIgnore();
    this.load();
  }

  /**
   * Retrieves or initializes the singleton GraphStore for a given workspace root.
   */
  public static get(workspaceRoot: string): GraphStore {
    let instance = this.instances.get(workspaceRoot);
    if (!instance) {
      instance = new GraphStore(workspaceRoot);
      this.instances.set(workspaceRoot, instance);
    }
    return instance;
  }

  /**
   * Clears all cached in-memory GraphStore instances.
   */
  public static clearInstances(): void {
    this.instances.clear();
  }

  private ensureDirectoryAndIgnore(): void {
    try {
      if (!fs.existsSync(this.graphDir)) {
        fs.mkdirSync(this.graphDir, { recursive: true });
      }

      // Write .contextlens/.gitignore with '*' so .contextlens/ is strictly ignored
      const innerGitignore = path.join(this.graphDir, '.gitignore');
      if (!fs.existsSync(innerGitignore)) {
        fs.writeFileSync(innerGitignore, '*\n', 'utf8');
      }

      // Also append to root .gitignore if present
      const gitignorePath = path.join(this.workspaceRoot, '.gitignore');
      if (fs.existsSync(gitignorePath)) {
        const content = fs.readFileSync(gitignorePath, 'utf8');
        if (!content.includes('.contextlens')) {
          fs.appendFileSync(gitignorePath, '\n# ContextLens local store\n.contextlens/\n');
        }
      }
    } catch (err) {
      console.error('[ContextLens] Failed to init .contextlens directory:', err);
    }
  }

  private rebuildIndexes(): void {
    this.nodeMap.clear();
    for (const node of this.graph.nodes) {
      this.nodeMap.set(node.id, node);
    }
    this.edgeSet.clear();
    for (const edge of this.graph.edges) {
      this.edgeSet.add(`${edge.source}::${edge.target}::${edge.relation}`);
    }
  }

  public load(): ProjectGraph {
    try {
      if (fs.existsSync(this.graphPath)) {
        const raw = fs.readFileSync(this.graphPath, 'utf8');
        this.graph = JSON.parse(raw);
        if (!Array.isArray(this.graph.nodes)) this.graph.nodes = [];
        if (!Array.isArray(this.graph.edges)) this.graph.edges = [];
      } else {
        this.save();
      }
    } catch (err) {
      console.error('[ContextLens] Error loading graph.json, resetting empty graph:', err);
      this.graph = { version: '1.0.0', updatedAt: Date.now(), nodes: [], edges: [] };
    }
    this.rebuildIndexes();
    return this.graph;
  }

  public save(): void {
    try {
      if (!fs.existsSync(this.graphDir)) {
        fs.mkdirSync(this.graphDir, { recursive: true });
      }
      this.graph.updatedAt = Date.now();
      fs.writeFileSync(this.graphPath, JSON.stringify(this.graph, null, 2), 'utf8');
    } catch (err) {
      console.error('[ContextLens] Error saving graph.json:', err);
    }
  }

  /**
   * Deeply redact string values in metadata object.
   */
  private redactMetadata(meta?: Record<string, any>): Record<string, any> | undefined {
    if (!meta) return undefined;
    const sanitized: Record<string, any> = {};
    for (const [k, v] of Object.entries(meta)) {
      if (typeof v === 'string') {
        sanitized[k] = Redaction.redact(v);
      } else if (Array.isArray(v)) {
        sanitized[k] = v.map(item => (typeof item === 'string' ? Redaction.redact(item) : item));
      } else if (v && typeof v === 'object') {
        sanitized[k] = this.redactMetadata(v);
      } else {
        sanitized[k] = v;
      }
    }
    return sanitized;
  }

  public addNode(node: GraphNode): void {
    const sanitizedNode: GraphNode = {
      ...node,
      label: Redaction.redact(node.label || ''),
      metadata: this.redactMetadata(node.metadata)
    };

    const existing = this.nodeMap.get(sanitizedNode.id);
    if (existing) {
      const merged: GraphNode = {
        ...existing,
        ...sanitizedNode,
        metadata: { ...existing.metadata, ...sanitizedNode.metadata }
      };
      this.nodeMap.set(sanitizedNode.id, merged);
      const idx = this.graph.nodes.findIndex(n => n.id === sanitizedNode.id);
      if (idx >= 0) this.graph.nodes[idx] = merged;
    } else {
      this.nodeMap.set(sanitizedNode.id, sanitizedNode);
      this.graph.nodes.push(sanitizedNode);
    }
  }

  public addNodes(nodes: GraphNode[]): void {
    for (const node of nodes) {
      this.addNode(node);
    }
  }

  public addEdge(edge: GraphEdge): void {
    const key = `${edge.source}::${edge.target}::${edge.relation}`;
    if (!this.edgeSet.has(key)) {
      this.edgeSet.add(key);
      this.graph.edges.push(edge);
    }
  }

  public addEdges(edges: GraphEdge[]): void {
    for (const edge of edges) {
      this.addEdge(edge);
    }
  }

  public getGraph(): ProjectGraph {
    return this.graph;
  }

  public getEpisodeSubgraph(episodeId: string): { nodes: GraphNode[]; edges: GraphEdge[] } {
    const episodeEdges = this.graph.edges.filter(
      e => e.sourceEpisode === episodeId || e.source === episodeId || e.target === episodeId
    );
    const nodeIds = new Set<string>();
    nodeIds.add(episodeId);

    for (const edge of episodeEdges) {
      nodeIds.add(edge.source);
      nodeIds.add(edge.target);
    }

    const episodeNodes = this.graph.nodes.filter(n => nodeIds.has(n.id) || n.sourceEpisode === episodeId);
    return {
      nodes: episodeNodes,
      edges: episodeEdges
    };
  }

  public logDecision(label: string, episodeId?: string, metadata?: Record<string, any>): GraphNode {
    const id = `decision_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const sanitizedLabel = Redaction.redact(label || '');
    const sanitizedMetadata = this.redactMetadata(metadata);

    const node: GraphNode = {
      id,
      label: sanitizedLabel,
      type: 'decision',
      sourceEpisode: episodeId,
      metadata: sanitizedMetadata,
      timestamp: Date.now()
    };
    this.addNode(node);

    if (episodeId) {
      this.addEdge({
        source: episodeId,
        target: id,
        relation: 'decided',
        confidence: 'EXTRACTED',
        confidenceScore: 1.0,
        sourceEpisode: episodeId
      });
    }

    this.save();
    return node;
  }

  /**
   * Compacts an episode upon closure:
   * Moves leaf symbol nodes (`sym:*`) belonging to this episode into .contextlens/archive/<episodeId>.json.
   * Keeps episode node, file nodes, and decision nodes in active graph.json.
   * Prunes dangling defines edges.
   */
  public compactEpisodeSymbols(closedEpisodeId: string): { prunedSymbols: number } {
    try {
      const archiveDir = path.join(this.graphDir, 'archive');
      if (!fs.existsSync(archiveDir)) {
        fs.mkdirSync(archiveDir, { recursive: true });
      }

      const symbolsToArchive = this.graph.nodes.filter(
        n => n.type === 'symbol' && n.sourceEpisode === closedEpisodeId
      );

      if (symbolsToArchive.length === 0) {
        return { prunedSymbols: 0 };
      }

      const symbolIds = new Set(symbolsToArchive.map(s => s.id));
      const edgesToArchive = this.graph.edges.filter(
        e => symbolIds.has(e.source) || symbolIds.has(e.target)
      );

      const archivePath = path.join(archiveDir, `${closedEpisodeId}.json`);
      const archiveData = {
        episodeId: closedEpisodeId,
        archivedAt: Date.now(),
        nodes: symbolsToArchive,
        edges: edgesToArchive
      };
      fs.writeFileSync(archivePath, JSON.stringify(archiveData, null, 2), 'utf8');

      this.graph.nodes = this.graph.nodes.filter(n => !symbolIds.has(n.id));
      this.graph.edges = this.graph.edges.filter(
        e => !symbolIds.has(e.source) && !symbolIds.has(e.target)
      );

      this.rebuildIndexes();
      this.save();
      return { prunedSymbols: symbolsToArchive.length };
    } catch (err) {
      console.error('[ContextLens] Failed to compact episode symbols:', err);
      return { prunedSymbols: 0 };
    }
  }
}
