# Publishing an app

Publishing puts an app online at one of your [connected providers](../providers/connecting). In a project, choose **Publish app** at the top right. The same button is in the **Publish** tab, and **Open publishing** appears in the conversation when Lotse suggests publishing. A dialog opens; the keyboard works throughout, and **Escape** or **Cancel** closes it without changing anything.

## Publish

1. Under **Publishing target**, choose one of your connected accounts. Each is a card with the provider and the account's name; the one the app runs on now is marked **Current**. **Connect more in Settings** leads to [Settings → Hosting and Git platforms](../providers/connecting). If no account is connected yet, the dialog offers **Connect a provider** instead.
2. Under **Planned changes**, Lotse shows what publishing to the chosen target will do. This is a dry run that changes nothing:
   - whether it is the **First deployment** to this provider or an **Update**,
   - the numbered steps it will take, e.g. _Create project_, _Create database "db"_, _Deploy_,
   - warnings, e.g. when the provider cannot run something the app needs, with providers that can,
   - under **Secrets the app needs**, a field for every [secret](./secrets) that has no value yet.

   Choosing another target checks again. If the check fails, the reason is shown with **Check again**.

3. Choose **Publish**. The first time an app goes to a provider, the dialog asks once more — **Publish for the first time?** — because this creates something publicly reachable that the provider may charge for. Confirm with **Yes, publish**, or go **Back** to the planned changes. Nothing is deployed before you confirm.

Custom domains are not set in the dialog; add them in the **Publish** tab, see [Custom domains](./domains).

The dialog then shows the **Progress**:

| Step                                  | What happens                                                                         |
| ------------------------------------- | ------------------------------------------------------------------------------------ |
| Building                              | The app is built: static files, or a container image for server apps.                |
| Preparing resources                   | Databases are created at the first deployment and their addresses passed to the app. |
| Deploying                             | The build is uploaded and the new version started at the provider.                   |
| Checking that the new version answers | Lotse calls the app until it answers.                                                |
| Finished                              | **Your app is live** with its address and **Open app**.                              |

You can close the dialog while it publishes: the deployment continues and appears under **Deployments** in the **Publish** tab; choosing **Publish app** again shows its progress.

If the new version does not answer, Lotse puts the previous version back (**Restoring the previous version**) where the provider supports it. A failed or stopped deployment never takes down the version that was running before.

## Publishing changes

After you change the app, choose **Publish app** again; the planned changes say **Update**. Updates need no extra confirmation. To publish automatically on every change, link a repository and set up [automatic deployments](../git/automatic-deployments).

## The published app

Once an app is published, the **Publish** tab starts with **Published app**: its status (e.g. _Running_), its address, its custom domains, the provider and when it was last published. **Open app** opens it in a new tab.

Under **Publish changes** follows the **Publish app** button that opens the dialog, then:

- **Deployments**: every published version with its state (_Live_, _Earlier_, _Rolled back_, _Failed_) and time; the five most recent first, **Show all** lists the rest. **Roll back…** next to an earlier deployment returns to it after you confirm **Roll back to this deployment?**. On providers without rollback (Dokploy, Pages), publish the earlier version instead: restore it under **Versions** and publish again.
- **Custom domain**: see [Custom domains](./domains).
- **Logs**: **Show logs** loads the app's latest log lines from the provider, **Refresh** loads them again. Static hosts have no logs.
- **Secrets**: see [Secrets and settings](./secrets).
- **Database backups**: for apps on your own server, see [Databases and backups](./databases).

## Taking an app offline

At the bottom of the tab, in the red **Remove the published app** box, choose **Remove published app…** and confirm. The app is removed at the provider and is no longer reachable. The project, its code and its versions stay in Lotse, so you can publish it again later.

Databases at an external provider (Neon, Supabase) are kept, so that no data is lost by accident; delete them at the provider if you no longer need them. On your own server, see [what is removed](../providers/own-server#removing-apps-from-the-server).

## Moving to another provider

Choose another account under **Publishing target** in the dialog and publish. The first deployment there needs the confirmation again. The app at the old provider keeps running until you remove it. Data in databases does not move by itself.
