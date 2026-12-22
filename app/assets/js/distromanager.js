const { DistributionAPI, HeliosDistribution } = require('helios-core/common')

const ConfigManager = require('./configmanager')
const CustomInstanceManager = require('./custominstancemanager')

// Old WesterosCraft url.
// exports.REMOTE_DISTRO_URL = 'http://mc.westeroscraft.com/WesterosCraftLauncher/distribution.json'
exports.REMOTE_DISTRO_URL = 'https://cmarcelomoro.github.io/steelpact-distro/distribution.json'

const api = new DistributionAPI(
    ConfigManager.getLauncherDirectory(),
    null, // Injected forcefully by the preloader.
    null, // Injected forcefully by the preloader.
    exports.REMOTE_DISTRO_URL,
    false
)

let baseRawDistribution = null
const originalGetDistribution = api.getDistribution.bind(api)
const originalRefreshDistributionOrFallback = api.refreshDistributionOrFallback.bind(api)

async function applyCustomInstancesToApi(sourceRaw) {
    if (!sourceRaw) {
        return api.distribution
    }
    baseRawDistribution = CustomInstanceManager.stripCustomServers(sourceRaw)
    const mergedRaw = CustomInstanceManager.mergeCustomInstancesIntoRawDistro(
        baseRawDistribution,
        ConfigManager.getCustomInstances()
    )
    api.rawDistribution = mergedRaw
    api.distribution = new HeliosDistribution(mergedRaw, api.commonDir, api.instanceDir)
    try {
        await api.writeDistributionToDisk(mergedRaw)
    } catch (_err) {
        // Keep in-memory merged distribution even if disk cache write fails.
    }
    return api.distribution
}

api.getDistribution = async function () {
    if (baseRawDistribution == null) {
        const loaded = await originalGetDistribution()
        return await applyCustomInstancesToApi(loaded.rawDistribution)
    }
    return api.distribution
}

api.refreshDistributionOrFallback = async function () {
    const refreshed = await originalRefreshDistributionOrFallback()
    if (!refreshed || !refreshed.rawDistribution) {
        return api.distribution
    }
    return await applyCustomInstancesToApi(refreshed.rawDistribution)
}

api.rebuildWithCustomInstances = async function () {
    if (baseRawDistribution == null) {
        const loaded = await originalGetDistribution()
        return await applyCustomInstancesToApi(loaded.rawDistribution)
    }
    return await applyCustomInstancesToApi(baseRawDistribution)
}

api.getBaseRawDistribution = function () {
    return baseRawDistribution
}

exports.DistroAPI = api