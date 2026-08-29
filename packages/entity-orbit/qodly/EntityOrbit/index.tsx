import { useEnhancedEditor, type T4DComponent } from '@ws-ui/webform-editor'
import config, { type IEntityOrbitProps } from './EntityOrbit.config'
import Build from './EntityOrbit.build'
import Render from './EntityOrbit.render'

const EntityOrbit: T4DComponent<IEntityOrbitProps> = (props) => {
  const { enabled } = useEnhancedEditor((state) => ({ enabled: state.options.enabled }))
  return enabled ? <Build {...props} /> : <Render {...props} />
}

EntityOrbit.craft = config.craft
EntityOrbit.info = config.info
EntityOrbit.defaultProps = config.defaultProps

export default EntityOrbit
