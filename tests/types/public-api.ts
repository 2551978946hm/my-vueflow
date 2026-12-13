import {
  MyVueFlow, Handle, type FlowNode, type FlowEdge, type MyVueFlowEvents, type MyVueFlowProps,
  type MyVueFlowInstance, type MyVueFlowListeners, type NodeProps, type ToolbarProps, type Viewport,
} from 'my-vueflow'

type Assert<T extends true> = T
type Reject<T extends false> = T
type IsAny<T> = 0 extends (1 & T) ? true : false
type Instance = InstanceType<typeof MyVueFlow>
type Props = Instance['$props']
type Port = InstanceType<typeof Handle>['$props']
type Review = { owner: string }

export type ContractChecks = [
  Assert<MyVueFlowProps extends Props ? true : false>,
  Assert<Instance extends MyVueFlowInstance ? true : false>,
  Reject<IsAny<Instance['addNode']>>,
  Reject<IsAny<Instance['$emit']>>,
  Reject<IsAny<NonNullable<Instance['$slots']['toolbar']>>>,
  Reject<IsAny<Parameters<NonNullable<Props['onNodeClick']>>[0]>>,
  Reject<{} extends Props ? true : false>,
  Reject<{ nodes: FlowNode[] } extends Props ? true : false>,
  Reject<{ id: string, type: 'source', position: 'middle' } extends Port ? true : false>,
  Reject<{ id: string, x: number } extends Parameters<Instance['addNode']>[0] ? true : false>,
  Reject<{ source: string } extends Parameters<Instance['addEdge']>[0] ? true : false>,
  Reject<{ x: string } extends Parameters<Instance['setViewport']>[0] ? true : false>,
  Reject<{ id: string } extends Parameters<Instance['updateNode']>[1] ? true : false>,
  Reject<(() => string) extends NonNullable<Props['beforeDelete']> ? true : false>,
  Reject<{ owner: number } extends NonNullable<FlowNode<Review>['data']> ? true : false>,
  Assert<null extends MyVueFlowEvents['connect-end'][0] ? true : false>,
  Assert<undefined extends ReturnType<Instance['getEdge']> ? true : false>,
]

export const listeners: MyVueFlowListeners = {
  'onUpdate:nodes': nodes => nodes.map(n => n.id),
  'onUpdate:edges': edges => edges.map(e => e.source),
  onCanvasClick: (point, event) => point.x + event.clientX,
  onNodeDragStop: ({ node, nodes }) => nodes.includes(node),
  onConnectEnd: edge => edge?.target,
  onDelete: selection => selection.edges.length,
}

export function checkUsage(api: Instance, node: FlowNode<Review>, edge: FlowEdge, props: NodeProps<Review>) {
  const owner: string | undefined = props.data?.owner
  const added: Promise<boolean> = api.addNode(node)
  const updated: Promise<boolean> = api.updateEdge(edge, { type: 'approval', label: '通过' })
  const view: Viewport = api.getViewport()
  api.$emit('node-click', node, new MouseEvent('click'))
  api.$emit('connect-end', null)
  api.$emit('update:edges', [edge])
  api.$slots.toolbar?.({} as ToolbarProps)
  api.fitView({ padding: 10 })
  return { added, updated, view, owner }
}
