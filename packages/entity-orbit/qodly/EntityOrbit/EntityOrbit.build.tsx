import { useEnhancedNode } from '@ws-ui/webform-editor'
import { EntityOrbitCanvas } from '../../src'
import { MOCK_ORBIT_MODEL, ORBIT_LABELS } from './mock-model'

export default function EntityOrbitBuild() {
  const {
    connectors: { connect },
  } = useEnhancedNode()

  return (
    <div ref={connect} style={{ width: '100%', height: '100%', minHeight: 280 }}>
      <EntityOrbitCanvas model={MOCK_ORBIT_MODEL} labels={ORBIT_LABELS} onSelect={() => undefined} />
    </div>
  )
}
