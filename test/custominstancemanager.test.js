const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs-extra')
const os = require('os')
const path = require('path')
const { Type } = require('helios-distribution-types')
const { HeliosDistribution } = require('helios-core/common')

const CustomInstanceManager = require('../app/assets/js/custominstancemanager')
const DistroMirror = require('../app/assets/js/distromirror')

function makeSampleRawDistro() {
    return {
        version: '1.0.0',
        rss: '',
        servers: [
            {
                id: 'SteelPact-1.20.1',
                name: 'SteelPact Oficial',
                description: 'Servidor Oficial',
                icon: 'https://example.com/icon.png',
                version: '2.0.0',
                address: '127.0.0.1:25565',
                minecraftVersion: '1.20.1',
                javaOptions: {
                    supported: '17.x',
                    suggestedMajor: 17
                },
                discord: {
                    shortId: 'SteelPact'
                },
                mainServer: true,
                autoconnect: true,
                modules: [
                    {
                        id: 'net.minecraftforge:forge:1.20.1-47.4.28:universal',
                        name: 'Minecraft Forge 47.4.28',
                        type: Type.ForgeHosted,
                        artifact: {
                            size: 100,
                            MD5: 'abc',
                            url: 'https://example.com/forge.jar',
                            path: 'net/minecraftforge/forge/1.20.1-47.4.28/forge-1.20.1-47.4.28-universal.jar'
                        },
                        subModules: [
                            {
                                id: '1.20.1-forge-47.4.28',
                                name: '1.20.1-forge-47.4.28.json',
                                type: Type.VersionManifest,
                                artifact: {
                                    size: 50,
                                    MD5: 'def',
                                    url: 'https://example.com/forge.json'
                                }
                            },
                            {
                                id: 'cpw.mods:securejarhandler:2.1.10',
                                name: 'securejarhandler',
                                type: Type.Library,
                                artifact: {
                                    size: 80,
                                    MD5: 'ghi',
                                    url: 'https://example.com/lib.jar',
                                    path: 'cpw/mods/securejarhandler/2.1.10/securejarhandler-2.1.10.jar'
                                }
                            },
                            {
                                id: 'com.example:hidden-mod:1.0.0',
                                name: 'Hidden Submod',
                                type: Type.ForgeMod,
                                artifact: {
                                    size: 120,
                                    MD5: 'jkl',
                                    url: 'https://example.com/hidden.jar',
                                    path: 'mods/hidden.jar'
                                }
                            }
                        ]
                    },
                    {
                        id: 'com.steelpact:steelpact:1.0.0',
                        name: 'SteelPact Mod',
                        type: Type.ForgeMod,
                        artifact: {
                            size: 200,
                            MD5: 'mno',
                            url: 'https://example.com/steelpact.jar',
                            path: 'mods/SteelPact.jar'
                        }
                    },
                    {
                        id: 'steelpact-config',
                        name: 'server.properties',
                        type: Type.File,
                        artifact: {
                            size: 10,
                            MD5: 'pqr',
                            url: 'https://example.com/cfg.json',
                            path: 'config/steelpact/bots.json'
                        }
                    }
                ]
            }
        ]
    }
}

test('generateInstanceId strips diacritics, lowercases and deduplicates collisions', () => {
    const id1 = CustomInstanceManager.generateInstanceId('Minha Instância #1!')
    assert.equal(id1, 'custom-minha-instancia-1')

    const id2 = CustomInstanceManager.generateInstanceId('Minha Instância #1!', [id1])
    assert.equal(id2, 'custom-minha-instancia-1-2')

    const id3 = CustomInstanceManager.generateInstanceId('Minha Instância #1!', [id1, id2])
    assert.equal(id3, 'custom-minha-instancia-1-3')

    const empty = CustomInstanceManager.generateInstanceId('   !!!  ')
    assert.equal(empty, 'custom-instance')
})

test('extractModLoaderModules keeps Forge runtime and strips all mods and files', () => {
    const raw = makeSampleRawDistro()
    const loaders = CustomInstanceManager.extractModLoaderModules(raw.servers[0])

    assert.equal(loaders.length, 1)
    assert.equal(loaders[0].type, Type.ForgeHosted)
    assert.equal(loaders[0].subModules.length, 2)

    const subTypes = loaders[0].subModules.map(m => m.type)
    assert.deepEqual(subTypes, [Type.VersionManifest, Type.Library])
})

test('mergeCustomInstancesIntoRawDistro keeps official server intact and is idempotent', () => {
    const raw = makeSampleRawDistro()
    const customDefs = [
        {
            id: 'custom-solo',
            name: 'Solo Modpack',
            description: 'Minha instância vazia',
            minecraftVersion: '1.20.1'
        }
    ]

    const mergedOnce = CustomInstanceManager.mergeCustomInstancesIntoRawDistro(raw, customDefs)
    const mergedTwice = CustomInstanceManager.mergeCustomInstancesIntoRawDistro(mergedOnce, customDefs)

    assert.equal(mergedTwice.servers.length, 2)

    const official = mergedTwice.servers[0]
    assert.equal(official.id, 'SteelPact-1.20.1')
    assert.equal(official.mainServer, true)
    assert.equal(official.autoconnect, true)
    assert.equal(official.modules.length, 3)

    const custom = mergedTwice.servers[1]
    assert.equal(custom.id, 'custom-solo')
    assert.equal(custom.mainServer, false)
    assert.equal(custom.autoconnect, false)
    assert.equal(custom.customInstance, true)
    assert.equal(custom.address, '')
    assert.equal(custom.discord, null)
    assert.equal(custom.modules.length, 1)
    assert.equal(custom.modules[0].type, Type.ForgeHosted)

    // Verify full compatibility with HeliosDistribution factory
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-distro-test-'))
    try {
        const hd = new HeliosDistribution(mergedTwice, path.join(tmpRoot, 'common'), path.join(tmpRoot, 'instances'))
        assert.equal(hd.getMainServer().rawServer.id, 'SteelPact-1.20.1')
        assert.equal(hd.getServerById('custom-solo').rawServer.customInstance, true)
        assert.equal(hd.getServerById('custom-solo').hostname, '')
    } finally {
        fs.removeSync(tmpRoot)
    }
})

test('ensureCustomInstanceFolder creates empty mods dir and deleteCustomInstanceFolder protects official dirs', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-inst-test-'))
    try {
        const officialDir = path.join(tmpRoot, 'SteelPact-1.20.1')
        fs.ensureDirSync(path.join(officialDir, 'mods'))
        fs.writeFileSync(path.join(officialDir, 'mods', 'SteelPact.jar'), 'jar')

        // Must refuse to delete official folder
        assert.equal(CustomInstanceManager.deleteCustomInstanceFolder(tmpRoot, 'SteelPact-1.20.1'), false)
        assert.equal(fs.existsSync(officialDir), true)

        // Custom folder created empty
        const customDir = CustomInstanceManager.ensureCustomInstanceFolder(tmpRoot, 'custom-my-pack')
        assert.ok(customDir)
        assert.equal(fs.existsSync(path.join(customDir, 'mods')), true)
        assert.deepEqual(fs.readdirSync(path.join(customDir, 'mods')), [])

        // Delete removes custom folder safely
        assert.equal(CustomInstanceManager.deleteCustomInstanceFolder(tmpRoot, 'custom-my-pack'), true)
        assert.equal(fs.existsSync(customDir), false)
        assert.equal(fs.existsSync(officialDir), true)
    } finally {
        fs.removeSync(tmpRoot)
    }
})

test('DistroMirror prunes extra mods on official server but never touches custom instances', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'sp-mirror-test-'))
    try {
        const commonDir = path.join(tmpRoot, 'common')
        const instanceDir = path.join(tmpRoot, 'instances')
        const merged = CustomInstanceManager.mergeCustomInstancesIntoRawDistro(
            makeSampleRawDistro(),
            [{ id: 'custom-user', name: 'User Pack' }]
        )
        const hd = new HeliosDistribution(merged, commonDir, instanceDir)

        const officialMods = path.join(instanceDir, 'SteelPact-1.20.1', 'mods')
        fs.ensureDirSync(officialMods)
        fs.writeFileSync(path.join(officialMods, 'SteelPact.jar'), 'official')
        fs.writeFileSync(path.join(officialMods, 'Unauthorized.jar'), 'extra')

        const officialResult = DistroMirror.syncServerMirror(hd.getServerById('SteelPact-1.20.1'), instanceDir)
        assert.deepEqual(officialResult.removed, ['mods/Unauthorized.jar'])
        assert.equal(fs.existsSync(path.join(officialMods, 'SteelPact.jar')), true)
        assert.equal(fs.existsSync(path.join(officialMods, 'Unauthorized.jar')), false)

        const customMods = path.join(instanceDir, 'custom-user', 'mods')
        fs.ensureDirSync(customMods)
        fs.writeFileSync(path.join(customMods, 'MyCustomMod.jar'), 'user-mod')

        const customResult = DistroMirror.syncServerMirror(hd.getServerById('custom-user'), instanceDir)
        assert.deepEqual(customResult.removed, [])
        assert.equal(fs.existsSync(path.join(customMods, 'MyCustomMod.jar')), true)
    } finally {
        fs.removeSync(tmpRoot)
    }
})
