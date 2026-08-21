import * as auth from './auth'
import * as catalog from './catalog'
import { clearCatalogCache, initializeStorage } from './client'
import * as entities from './entities'
import * as entitySets from './entity-sets'
import * as methods from './methods'
import * as mutations from './mutations'

export {
  clearCatalogCache,
  clearCatalogCacheAndStorage,
  clearEntitySetCache,
  client,
  reconfigureClient,
} from './client'
export {
  CREATE_ENTITIES_BATCH_SIZE,
  CREATE_ENTITIES_MEDIA_CHUNK,
  CREATE_ENTITIES_PREPARE_YIELD,
  type CreateManyEntitiesOptions,
  type CreateManyProgressPhase,
  type EntitySetReleaseInput,
} from './constants'
export { formatThrownError, isTransportError } from './errors'
export { coerceFilterParams } from './filter-params'

export const api = {
  /**
   * Initialize storage with base BASEID (call before using tabs)
   */
  initializeStorage,

  /**
   * Clear the in-memory REST catalog cache so the next catalog read hits the network.
   */
  clearCatalogCache,

  loginWithAccessKey: auth.loginWithAccessKey,
  getServerInfo: auth.getServerInfo,

  getDataclassList: catalog.getDataclassList,
  getDataclassCount: catalog.getDataclassCount,
  getDataclassCounts: catalog.getDataclassCounts,
  getDataclasses: catalog.getDataclasses,
  getCatalog: catalog.getCatalog,
  getDatabaseIdentity: catalog.getDatabaseIdentity,
  getDataclassSchema: catalog.getDataclassSchema,

  createEntitySet: entitySets.createEntitySet,
  combineEntitySets: entitySets.combineEntitySets,
  releaseEntitySet: entitySets.releaseEntitySet,
  releaseEntitySets: entitySets.releaseEntitySets,

  getEntities: entities.getEntities,
  getEntity: entities.getEntity,
  fetchRelated: entities.fetchRelated,
  getDistinctValues: entities.getDistinctValues,
  computeAttribute: entities.computeAttribute,
  fetchAllEntities: entities.fetchAllEntities,

  createEntity: mutations.createEntity,
  updateEntity: mutations.updateEntity,
  deleteEntity: mutations.deleteEntity,
  deleteManyEntities: mutations.deleteManyEntities,
  createManyEntities: mutations.createManyEntities,
  updateManyEntities: mutations.updateManyEntities,

  callMethod: methods.callMethod,
  uploadFile: methods.uploadFile,
  fetchBinary: methods.fetchBinary,
}

export type { CreatedEntityRow, EntityQueryParams } from './constants'
