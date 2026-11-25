import { describe, it, expect, beforeEach } from "vitest";
import NodeflowData from "../src/NodeflowData";
import Vec2 from "../src/Vec2";

const connector = (id: string) => ({
  id,
  hovered: false,
  position: { x: 0, y: 0 },
});

const addNode = (canvas: NodeflowData, x: number, y: number) =>
  canvas.addNode(
    {
      position: { x, y },
      connectorSections: {
        in: { id: "in", connectors: { i: connector("i") } },
        out: { id: "out", connectors: { o: connector("o") } },
      },
    },
    false,
  );

const connect = (canvas: NodeflowData, from: string, to: string) =>
  canvas.addConnection(
    {
      sourceNodeId: from,
      sourceConnectorId: "o",
      destinationNodeId: to,
      destinationConnectorId: "i",
    },
    false,
  );

describe("clipboard", () => {
  let canvas: NodeflowData;

  beforeEach(() => {
    NodeflowData.clipboard = undefined;
    canvas = new NodeflowData("clipboard-canvas");
  });

  it("pastes copies with their inner connections, groups and layout", () => {
    const a = addNode(canvas, 10, 20);
    const b = addNode(canvas, 110, 70);
    const outside = addNode(canvas, 500, 500);
    connect(canvas, a.id, b.id);
    connect(canvas, b.id, outside.id);
    canvas.addGroup([a.id, b.id], { title: "Pair" }, false);
    canvas.mouseData.selections.addNode(a);
    canvas.mouseData.selections.addNode(b);

    expect(canvas.copySelection()).toEqual([a.id, b.id]);
    const pasted = canvas.pasteClipboard(Vec2.of(1000, 1000));

    expect(pasted).toHaveLength(2);
    expect(canvas.nodes.size).toBe(5);
    const [pa, pb] = pasted;
    expect(pa.position.serialize()).toEqual({ x: 1000, y: 1000 });
    expect(pb.position.serialize()).toEqual({ x: 1100, y: 1050 });
    expect(canvas.getAllDestinationConnections(pa.id)).toHaveLength(1);
    expect(canvas.getAllDestinationConnections(pb.id)).toHaveLength(0);
    expect(canvas.getGroupOfNode(pa.id)?.title).toBe("Pair");
    expect(canvas.getGroupOfNode(pa.id)).toBe(canvas.getGroupOfNode(pb.id));
    expect(canvas.getGroupOfNode(pa.id)).not.toBe(canvas.getGroupOfNode(a.id));
    expect(canvas.mouseData.heldNodes).toEqual(pasted);
  });

  it("cuts as one undo step", () => {
    const a = addNode(canvas, 0, 0);
    canvas.mouseData.selections.addNode(a);

    canvas.cutSelection();
    expect(canvas.nodes.has(a.id)).toBe(false);
    canvas.changes.undo();
    expect(canvas.nodes.has(a.id)).toBe(true);
  });

  it("pastes into another canvas, skipping nodes it rejects", () => {
    const a = addNode(canvas, 0, 0);
    const b = addNode(canvas, 0, 0);
    b.customData = { skip: true } as unknown as CustomNodeflowDataType;
    canvas.mouseData.selections.addNode(a);
    canvas.mouseData.selections.addNode(b);
    canvas.copySelection();

    const other = new NodeflowData("clipboard-other", {
      canClipboardNode: (node) =>
        !(node.customData as { skip?: boolean }).skip,
    });
    expect(other.pasteClipboard(Vec2.zero())).toHaveLength(1);
    expect(other.nodes.size).toBe(1);
  });
});
