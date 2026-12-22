const fs = require('fs-extra')
const path = require('path')
const { Type } = require('helios-distribution-types')

const CUSTOM_ID_PREFIX = 'custom-'
const DEFAULT_ICON = 'assets/images/SealCircle.png'
const LOADER_TYPES = new Set([Type.ForgeHosted, Type.Forge, Type.Fabric])
const RUNTIME_SUBMODULE_TYPES = new Set([
    Type.VersionManifest,
    Type.Library,
    Type.ForgeHosted,
    Type.Forge,
    Type.Fabric
])

function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj))
}

function isCustomInstanceId(id) {
    return typeof id === 'string' && id.startsWith(CUSTOM_ID_PREFIX)
}

function generateInstanceId(name, existingIds = []) {
    const raw = typeof name === 'string' ? name : ''
    const slug = raw
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32)
        .replace(/-+$/g, '')

    const base = `${CUSTOM_ID_PREFIX}${slug || 'instance'}`
    const taken = new Set(Array.isArray(existingIds) ? existingIds : Array.from(existingIds || []))
    if (!taken.has(base)) {
        return base
    }
    let counter = 2
    while (taken.has(`${base}-${counter}`)) {
        counter += 1
    }
    return `${base}-${counter}`
}

function filterRuntimeSubModules(subModules) {
    if (!Array.isArray(subModules)) {
        return []
    }
    const result = []
    for (const sub of subModules) {
        if (!sub || !RUNTIME_SUBMODULE_TYPES.has(sub.type)) {
            continue
        }
        const copy = deepClone(sub)
        if (Array.isArray(sub.subModules) && sub.subModules.length > 0) {
            copy.subModules = filterRuntimeSubModules(sub.subModules)
        } else {
            delete copy.subModules
        }
        result.push(copy)
    }
    return result
}

function extractModLoaderModules(baseRawServer) {
    if (!baseRawServer || !Array.isArray(baseRawServer.modules)) {
        return []
    }
    const loaders = []
    for (const mdl of baseRawServer.modules) {
        if (!mdl || !LOADER_TYPES.has(mdl.type)) {
            continue
        }
        const copy = deepClone(mdl)
        if (Array.isArray(mdl.subModules) && mdl.subModules.length > 0) {
            copy.subModules = filterRuntimeSubModules(mdl.subModules)
        } else {
            delete copy.subModules
        }
        loaders.push(copy)
    }
    return loaders
}

function buildCustomRawServer(customDef, baseRawServer) {
    if (!customDef || !isCustomInstanceId(customDef.id) || !baseRawServer) {
        return null
    }
    return {
        id: customDef.id,
        name: (customDef.name || customDef.id).trim(),
        description: typeof customDef.description === 'string' ? customDef.description.trim() : '',
        icon: customDef.icon || DEFAULT_ICON,
        version: 'Custom',
        address: '',
        minecraftVersion: customDef.minecraftVersion || baseRawServer.minecraftVersion,
        javaOptions: baseRawServer.javaOptions ? deepClone(baseRawServer.javaOptions) : undefined,
        discord: null,
        mainServer: false,
        autoconnect: false,
        customInstance: true,
        modules: extractModLoaderModules(baseRawServer)
    }
}

function stripCustomServers(rawDistro) {
    if (!rawDistro || typeof rawDistro !== 'object') {
        return rawDistro
    }
    const clean = deepClone(rawDistro)
    if (Array.isArray(clean.servers)) {
        clean.servers = clean.servers.filter(s => s && s.customInstance !== true && !isCustomInstanceId(s.id))
    } else {
        clean.servers = []
    }
    return clean
}

function mergeCustomInstancesIntoRawDistro(rawDistro, customInstances = []) {
    const clean = stripCustomServers(rawDistro)
    if (!clean || !Array.isArray(clean.servers) || clean.servers.length === 0) {
        return clean
    }

    const baseRawServer = clean.servers.find(s => s.mainServer === true) || clean.servers[0]
    const existingIds = new Set(clean.servers.map(s => s.id))

    if (Array.isArray(customInstances)) {
        for (const def of customInstances) {
            if (!def || !isCustomInstanceId(def.id) || existingIds.has(def.id)) {
                continue
            }
            const customServer = buildCustomRawServer(def, baseRawServer)
            if (customServer) {
                clean.servers.push(customServer)
                existingIds.add(customServer.id)
            }
        }
    }

    return clean
}

function ensureCustomInstanceFolder(instanceDir, id) {
    if (!instanceDir || !isCustomInstanceId(id)) {
        return null
    }
    const targetDir = path.join(instanceDir, id)
    const modsDir = path.join(targetDir, 'mods')
    fs.ensureDirSync(targetDir)
    fs.ensureDirSync(modsDir)
    return targetDir
}

function deleteCustomInstanceFolder(instanceDir, id) {
    if (!instanceDir || !isCustomInstanceId(id)) {
        return false
    }
    const targetDir = path.resolve(instanceDir, id)
    const rootDir = path.resolve(instanceDir)
    if (!targetDir.startsWith(rootDir + path.sep) || targetDir === rootDir) {
        return false
    }
    if (fs.existsSync(targetDir)) {
        fs.removeSync(targetDir)
    }
    return true
}

module.exports = {
    CUSTOM_ID_PREFIX,
    DEFAULT_ICON,
    isCustomInstanceId,
    generateInstanceId,
    extractModLoaderModules,
    buildCustomRawServer,
    stripCustomServers,
    mergeCustomInstancesIntoRawDistro,
    ensureCustomInstanceFolder,
    deleteCustomInstanceFolder
}
