const {ipcRenderer}  = require('electron')
const fs             = require('fs-extra')
const os             = require('os')
const path           = require('path')

const ConfigManager         = require('./configmanager')
const CustomInstanceManager = require('./custominstancemanager')
const DistroMirror          = require('./distromirror')
const { DistroAPI }  = require('./distromanager')
const LangLoader     = require('./langloader')
const { LoggerUtil } = require('helios-core')
// eslint-disable-next-line no-unused-vars
const { HeliosDistribution } = require('helios-core/common')

const logger = LoggerUtil.getLogger('Preloader')

logger.info('Loading..')

// Load ConfigManager
ConfigManager.load()

// Yuck!
// TODO Fix this
DistroAPI['commonDir'] = ConfigManager.getCommonDirectory()
DistroAPI['instanceDir'] = ConfigManager.getInstanceDirectory()

// Load Strings
LangLoader.setupLanguage()

/**
 * 
 * @param {HeliosDistribution} data 
 */
function onDistroLoad(data){
    if(data != null){
        const mainServ = data.getMainServer()
        const instanceDir = ConfigManager.getInstanceDirectory()

        // Always ensure the official SteelPact instance folder exists and stays mirrored.
        if(mainServ != null){
            try {
                fs.ensureDirSync(path.join(instanceDir, mainServ.rawServer.id))
                DistroMirror.syncServerMirror(mainServ, instanceDir)
            } catch (err) {
                logger.warn('Failed initial official distro mirror sync on startup:', err)
            }
        }

        // Resolve the selected server if its value has yet to be set.
        if(ConfigManager.getSelectedServer() == null || data.getServerById(ConfigManager.getSelectedServer()) == null){
            logger.info('Determining default selected server..')
            if(mainServ != null){
                ConfigManager.setSelectedServer(mainServ.rawServer.id)
                ConfigManager.save()
            }
        }

        // Ensure every user-created custom instance has its own folder and empty mods dir.
        for(const customInst of ConfigManager.getCustomInstances()){
            try {
                CustomInstanceManager.ensureCustomInstanceFolder(instanceDir, customInst.id)
            } catch (err) {
                logger.warn(`Failed ensuring custom instance folder for ${customInst.id}:`, err)
            }
        }

        try {
            const selectedServ = data.getServerById(ConfigManager.getSelectedServer())
            if(selectedServ != null && mainServ != null && selectedServ.rawServer.id !== mainServ.rawServer.id && !selectedServ.rawServer.customInstance){
                DistroMirror.syncServerMirror(selectedServ, instanceDir)
            }
        } catch (err) {
            logger.warn('Failed selected server distro mirror sync on startup:', err)
        }
    }
    ipcRenderer.send('distributionIndexDone', data != null)
}

// Ensure Distribution is downloaded and cached.
DistroAPI.getDistribution()
    .then(heliosDistro => {
        logger.info('Loaded distribution index.')

        onDistroLoad(heliosDistro)
    })
    .catch(err => {
        logger.info('Failed to load an older version of the distribution index.')
        logger.info('Application cannot run.')
        logger.error(err)

        onDistroLoad(null)
    })

// Clean up temp dir incase previous launches ended unexpectedly. 
fs.remove(path.join(os.tmpdir(), ConfigManager.getTempNativeFolder()), (err) => {
    if(err){
        logger.warn('Error while cleaning natives directory', err)
    } else {
        logger.info('Cleaned natives directory.')
    }
})